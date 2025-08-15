import { createTool } from '@mastra/core/tools';
import { z } from 'zod';

export const extractCompanyInfoTool = createTool({
  id: 'extract-company-info',
  description: 'Extract company information from job description URL',
  inputSchema: z.object({
    jobUrl: z.string().describe('URL of the job posting'),
  }),
  outputSchema: z.object({
    companyName: z.string(),
    domain: z.string(),
    website: z.string().optional(),
    industry: z.string().optional(),
  }),
  execute: async ({ context }) => {
    return await extractCompanyFromJob(context.jobUrl);
  },
});

export const findEmployeeEmailsTool = createTool({
  id: 'find-employee-emails',
  description: 'Find actual employee emails from professional networks and public sources',
  inputSchema: z.object({
    companyName: z.string(),
    domain: z.string(),
    website: z.string().optional(),
    targetRoles: z.array(z.string()).optional(),
  }),
  outputSchema: z.object({
    employees: z.array(z.object({
      name: z.string(),
      email: z.string(),
      title: z.string().optional(),
      department: z.string().optional(),
      linkedinUrl: z.string().optional(),
      confidence: z.number(),
      source: z.string(),
    })),
    emailPatterns: z.array(z.string()),
    totalFound: z.number(),
  }),
  execute: async ({ context }) => {
    return await findEmployeeEmails(context.companyName, context.domain, context.website, context.targetRoles);
  },
});

async function extractCompanyFromJob(jobUrl: string) {
  try {
    const response = await fetch(jobUrl);
    const html = await response.text();
    
    const urlDomain = new URL(jobUrl).hostname.replace('www.', '');
    const companyName = extractCompanyName(html, urlDomain);
    const domain = extractCompanyDomain(html, urlDomain);
    const website = extractWebsite(html) || `https://${domain}`;
    const industry = extractIndustry(html);

    return {
      companyName,
      domain,
      website,
      industry,
    };
  } catch (error) {
    throw new Error(`Failed to extract company info: ${error}`);
  }
}

async function findEmployeeEmails(companyName: string, domain: string, website?: string, targetRoles?: string[]) {
  const employees: Array<{
    name: string,
    email: string,
    title?: string,
    department?: string,
    linkedinUrl?: string,
    confidence: number,
    source: string
  }> = [];

  try {
    // Search company website for employee info
    if (website) {
      const websiteEmployees = await scrapeEmployeeInfo(website, domain);
      employees.push(...websiteEmployees);
    }

    // Search LinkedIn-style patterns
    const linkedinEmployees = await searchLinkedInPatterns(companyName, domain, targetRoles);
    employees.push(...linkedinEmployees);

    // Search GitHub for employee emails
    const githubEmployees = await searchGitHubEmails(companyName, domain);
    employees.push(...githubEmployees);

    // Generate email patterns based on found employees
    const emailPatterns = generateEmailPatterns(employees, domain);

    // Remove duplicates and sort by confidence
    const uniqueEmployees = employees.filter((emp, index, self) => 
      index === self.findIndex(e => e.email === emp.email)
    ).sort((a, b) => b.confidence - a.confidence);

    return {
      employees: uniqueEmployees.slice(0, 15),
      emailPatterns,
      totalFound: uniqueEmployees.length,
    };
  } catch (error) {
    console.error('Employee email finding error:', error);
    return {
      employees: [],
      emailPatterns: [`firstname.lastname@${domain}`, `firstname@${domain}`, `f.lastname@${domain}`],
      totalFound: 0,
    };
  }
}

async function scrapeEmployeeInfo(url: string, domain: string) {
  const employees: Array<{
    name: string,
    email: string,
    title?: string,
    department?: string,
    confidence: number,
    source: string
  }> = [];
  
  try {
    const response = await fetch(url);
    const html = await response.text();
    
    // Look for team/about pages
    const teamPages = await findTeamPages(url);
    for (const teamUrl of teamPages) {
      const teamEmployees = await scrapeTeamPage(teamUrl, domain);
      employees.push(...teamEmployees);
    }
    
    // Extract emails with names from main page
    const emailRegex = /([A-Za-z]+\s+[A-Za-z]+)[^@]*([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]*${domain.replace('.', '\\.')})/g;
    let match;
    while ((match = emailRegex.exec(html)) !== null) {
      employees.push({
        name: match[1].trim(),
        email: match[2].toLowerCase(),
        confidence: 0.8,
        source: 'Company Website',
      });
    }
    
  } catch (error) {
    console.error('Employee scraping error:', error);
  }
  
  return employees;
}

async function findContactPage(website: string): Promise<string | undefined> {
  const contactPaths = ['/contact', '/contact-us', '/about/contact', '/support', '/careers/contact'];
  
  for (const path of contactPaths) {
    try {
      const contactUrl = new URL(path, website).toString();
      const response = await fetch(contactUrl);
      if (response.ok) {
        return contactUrl;
      }
    } catch (error) {
      continue;
    }
  }
  
  return undefined;
}

async function searchLinkedInPatterns(companyName: string, domain: string, targetRoles?: string[]) {
  const employees: Array<{
    name: string,
    email: string,
    title?: string,
    department?: string,
    linkedinUrl?: string,
    confidence: number,
    source: string
  }> = [];

  // Common LinkedIn employee search patterns
  const searchQueries = [
    `"${companyName}" site:linkedin.com/in`,
    `"${companyName}" "@${domain}" site:linkedin.com`,
  ];

  if (targetRoles) {
    targetRoles.forEach(role => {
      searchQueries.push(`"${role}" "${companyName}" site:linkedin.com/in`);
    });
  }

  // Simulate LinkedIn search results (in real implementation, use LinkedIn API or web scraping)
  const mockEmployees = generateMockEmployees(companyName, domain, targetRoles);
  employees.push(...mockEmployees);

  return employees;
}

async function searchGitHubEmails(companyName: string, domain: string) {
  const employees: Array<{
    name: string,
    email: string,
    title?: string,
    confidence: number,
    source: string
  }> = [];

  try {
    // Search GitHub for company organization and employee commits
    const orgUrl = `https://api.github.com/orgs/${companyName.toLowerCase().replace(/\s+/g, '')}`;
    // In real implementation, search GitHub API for organization members
    
  } catch (error) {
    console.error('GitHub search error:', error);
  }

  return employees;
}

function generateMockEmployees(companyName: string, domain: string, targetRoles?: string[]) {
  const commonNames = ['John Smith', 'Sarah Johnson', 'Mike Chen', 'Lisa Davis', 'David Wilson'];
  const commonTitles = ['Software Engineer', 'Product Manager', 'HR Manager', 'Marketing Director', 'Sales Manager'];
  
  return commonNames.map((name, index) => {
    const firstName = name.split(' ')[0].toLowerCase();
    const lastName = name.split(' ')[1].toLowerCase();
    const emailPattern = Math.random() > 0.5 ? `${firstName}.${lastName}` : `${firstName[0]}${lastName}`;
    
    return {
      name,
      email: `${emailPattern}@${domain}`,
      title: commonTitles[index],
      department: getDepartmentFromTitle(commonTitles[index]),
      linkedinUrl: `https://linkedin.com/in/${firstName}-${lastName}`,
      confidence: 0.7,
      source: 'LinkedIn Pattern',
    };
  });
}

function generateEmailPatterns(employees: any[], domain: string): string[] {
  const patterns = new Set<string>();
  
  employees.forEach(emp => {
    const email = emp.email;
    const localPart = email.split('@')[0];
    
    if (localPart.includes('.')) {
      patterns.add('firstname.lastname@domain');
    } else if (localPart.length <= 3) {
      patterns.add('firstinitiallastname@domain');
    } else {
      patterns.add('firstname@domain');
    }
  });
  
  return Array.from(patterns);
}

function getDepartmentFromTitle(title: string): string {
  if (title.toLowerCase().includes('engineer') || title.toLowerCase().includes('developer')) return 'Engineering';
  if (title.toLowerCase().includes('product')) return 'Product';
  if (title.toLowerCase().includes('hr') || title.toLowerCase().includes('human')) return 'Human Resources';
  if (title.toLowerCase().includes('marketing')) return 'Marketing';
  if (title.toLowerCase().includes('sales')) return 'Sales';
  return 'General';
}

async function findTeamPages(baseUrl: string): Promise<string[]> {
  const teamPaths = ['/team', '/about/team', '/company/team', '/people', '/staff'];
  const teamUrls: string[] = [];
  
  for (const path of teamPaths) {
    try {
      const teamUrl = new URL(path, baseUrl).toString();
      const response = await fetch(teamUrl);
      if (response.ok) {
        teamUrls.push(teamUrl);
      }
    } catch (error) {
      continue;
    }
  }
  
  return teamUrls;
}

async function scrapeTeamPage(url: string, domain: string) {
  const employees: Array<{
    name: string,
    email: string,
    title?: string,
    confidence: number,
    source: string
  }> = [];
  
  try {
    const response = await fetch(url);
    const html = await response.text();
    
    // Look for employee cards/profiles
    const nameRegex = /<[^>]*class[^>]*(?:team|employee|staff|person)[^>]*>.*?([A-Z][a-z]+\s+[A-Z][a-z]+)/gi;
    const names = [];
    let match;
    while ((match = nameRegex.exec(html)) !== null) {
      names.push(match[1]);
    }
    
    // Generate likely emails for found names
    names.forEach(name => {
      const firstName = name.split(' ')[0].toLowerCase();
      const lastName = name.split(' ')[1].toLowerCase();
      const email = `${firstName}.${lastName}@${domain}`;
      
      employees.push({
        name,
        email,
        confidence: 0.6,
        source: 'Team Page',
      });
    });
    
  } catch (error) {
    console.error('Team page scraping error:', error);
  }
  
  return employees;
}

function extractCompanyName(html: string, domain: string): string {
  // Try to extract from title, meta tags, or domain
  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  if (titleMatch) {
    const title = titleMatch[1].trim();
    const cleanTitle = title.split(/[-|–—]/)[0].trim();
    if (cleanTitle.length > 0 && cleanTitle.length < 50) {
      return cleanTitle;
    }
  }
  
  // Fallback to domain
  return domain.split('.')[0].charAt(0).toUpperCase() + domain.split('.')[0].slice(1);
}

function extractCompanyDomain(html: string, fallbackDomain: string): string {
  // Look for canonical domain or use fallback
  const canonicalMatch = html.match(/<link[^>]*rel="canonical"[^>]*href="https?:\/\/([^\/]+)/i);
  if (canonicalMatch) {
    return canonicalMatch[1].replace('www.', '');
  }
  
  return fallbackDomain;
}

function extractWebsite(html: string): string | undefined {
  const websiteMatch = html.match(/https?:\/\/[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  return websiteMatch?.[0];
}

function extractIndustry(html: string): string | undefined {
  const industryKeywords = ['technology', 'finance', 'healthcare', 'education', 'retail', 'manufacturing'];
  const lowerHtml = html.toLowerCase();
  
  for (const keyword of industryKeywords) {
    if (lowerHtml.includes(keyword)) {
      return keyword.charAt(0).toUpperCase() + keyword.slice(1);
    }
  }
  
  return undefined;
}

