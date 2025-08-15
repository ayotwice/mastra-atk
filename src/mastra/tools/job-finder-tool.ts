import { createTool } from '@mastra/core/tools';
import { z } from 'zod';

export const searchCompanyJobsTool = createTool({
  id: 'search-company-jobs',
  description: 'Search for specific job types within a target organization',
  inputSchema: z.object({
    companyName: z.string().describe('Name of the target organization'),
    websiteUrl: z.string().optional().describe('Company website URL'),
    jobTypes: z.array(z.string()).describe('Types of jobs to search for'),
    location: z.string().optional().describe('Preferred job location'),
  }),
  outputSchema: z.object({
    jobs: z.array(z.object({
      title: z.string(),
      department: z.string().optional(),
      location: z.string().optional(),
      jobUrl: z.string(),
      description: z.string(),
      requirements: z.array(z.string()),
      postedDate: z.string().optional(),
      matchScore: z.number(),
      source: z.string(),
    })),
    totalFound: z.number(),
    searchSources: z.array(z.string()),
  }),
  execute: async ({ context }) => {
    return await findCompanyJobs(context.companyName, context.websiteUrl, context.jobTypes, context.location);
  },
});

export const analyzeJobMatchTool = createTool({
  id: 'analyze-job-match',
  description: 'Analyze how well found jobs match the requested job types',
  inputSchema: z.object({
    requestedTypes: z.array(z.string()),
    foundJobs: z.array(z.object({
      title: z.string(),
      description: z.string(),
      requirements: z.array(z.string()),
    })),
  }),
  outputSchema: z.object({
    exactMatches: z.array(z.string()),
    closeMatches: z.array(z.string()),
    relatedRoles: z.array(z.string()),
    recommendations: z.array(z.string()),
  }),
  execute: async ({ context }) => {
    return analyzeJobMatches(context.requestedTypes, context.foundJobs);
  },
});

async function findCompanyJobs(companyName: string, websiteUrl?: string, jobTypes?: string[], location?: string) {
  const jobs: Array<{
    title: string,
    department?: string,
    location?: string,
    jobUrl: string,
    description: string,
    requirements: string[],
    postedDate?: string,
    matchScore: number,
    source: string
  }> = [];

  const searchSources: string[] = [];

  try {
    // Only search company website and careers pages
    if (websiteUrl) {
      const careerJobs = await searchCareersPage(websiteUrl, jobTypes);
      jobs.push(...careerJobs);
      searchSources.push('Company Website');
    } else {
      // If no website provided, try to find it
      const guessedWebsite = `https://${companyName.toLowerCase().replace(/\s+/g, '')}.com`;
      try {
        const careerJobs = await searchCareersPage(guessedWebsite, jobTypes);
        jobs.push(...careerJobs);
        searchSources.push('Company Website');
      } catch (error) {
        console.log('Could not access guessed website');
      }
    }

    // Remove duplicates and sort by match score
    const uniqueJobs = jobs.filter((job, index, self) => 
      index === self.findIndex(j => j.title === job.title && j.jobUrl === job.jobUrl)
    ).sort((a, b) => b.matchScore - a.matchScore);

    return {
      jobs: uniqueJobs,
      totalFound: uniqueJobs.length,
      searchSources,
    };
  } catch (error) {
    console.error('Job search error:', error);
    return {
      jobs: [],
      totalFound: 0,
      searchSources: ['Company Website'],
    };
  }
}

async function searchCareersPage(websiteUrl: string, jobTypes?: string[]) {
  const jobs: Array<{
    title: string,
    department?: string,
    location?: string,
    jobUrl: string,
    description: string,
    requirements: string[],
    postedDate?: string,
    matchScore: number,
    source: string
  }> = [];

  try {
    const careerUrls = await findCareerPages(websiteUrl);
    
    for (const careerUrl of careerUrls) {
      const response = await fetch(careerUrl);
      const html = await response.text();
      
      const pageJobs = extractJobsFromHTML(html, careerUrl, jobTypes);
      jobs.push(...pageJobs);
    }
  } catch (error) {
    console.error('Careers page search error:', error);
  }

  return jobs;
}



async function findCareerPages(websiteUrl: string): Promise<string[]> {
  const careerPaths = ['/careers', '/jobs', '/opportunities', '/work-with-us', '/join-us', '/hiring'];
  const careerUrls: string[] = [];
  
  for (const path of careerPaths) {
    try {
      const careerUrl = new URL(path, websiteUrl).toString();
      const response = await fetch(careerUrl);
      if (response.ok) {
        careerUrls.push(careerUrl);
      }
    } catch (error) {
      continue;
    }
  }
  
  return careerUrls;
}

function extractJobsFromHTML(html: string, baseUrl: string, jobTypes?: string[]) {
  const jobs: Array<{
    title: string,
    department?: string,
    location?: string,
    jobUrl: string,
    description: string,
    requirements: string[],
    matchScore: number,
    source: string
  }> = [];

  // Extract job titles and links
  const jobRegex = /<a[^>]*href="([^"]*)"[^>]*>([^<]*(?:engineer|developer|analyst|manager|specialist|coordinator|director)[^<]*)</gi;
  let match;
  
  while ((match = jobRegex.exec(html)) !== null) {
    const jobUrl = new URL(match[1], baseUrl).toString();
    const title = match[2].trim();
    
    const matchScore = calculateJobMatchScore(title, jobTypes);
    
    if (matchScore > 0.3) {
      jobs.push({
        title,
        jobUrl,
        description: `${title} position at the company`,
        requirements: extractRequirementsFromContext(html, title),
        matchScore,
        source: 'Company Website',
      });
    }
  }

  return jobs;
}



function generateJobTitleVariations(jobType: string): string[] {
  const variations: string[] = [];
  const levels = ['Junior', 'Senior', 'Lead', 'Principal'];
  const formats = ['', 'Specialist', 'Engineer', 'Analyst', 'Manager'];
  
  // Add exact match
  variations.push(jobType);
  
  // Add variations with levels
  levels.forEach(level => {
    variations.push(`${level} ${jobType}`);
  });
  
  // Add variations with formats
  formats.forEach(format => {
    if (format && !jobType.toLowerCase().includes(format.toLowerCase())) {
      variations.push(`${jobType} ${format}`);
    }
  });
  
  return variations.slice(0, 5);
}

function generateMockRequirements(jobType: string): string[] {
  const commonReqs = ['Bachelor\'s degree', '3+ years experience', 'Strong communication skills'];
  
  const specificReqs: Record<string, string[]> = {
    'information security': ['CISSP certification', 'Security frameworks knowledge', 'Risk assessment experience'],
    'devops': ['AWS/Azure experience', 'Docker/Kubernetes', 'CI/CD pipelines'],
    'security analyst': ['SIEM tools', 'Incident response', 'Vulnerability assessment'],
    'software engineer': ['Programming languages', 'Agile methodology', 'Version control'],
  };
  
  const jobSpecific = specificReqs[jobType.toLowerCase()] || ['Relevant technical skills'];
  
  return [...commonReqs, ...jobSpecific];
}

function calculateJobMatchScore(title: string, jobTypes?: string[]): number {
  if (!jobTypes) return 0.5;
  
  const lowerTitle = title.toLowerCase();
  let maxScore = 0;
  
  jobTypes.forEach(jobType => {
    const lowerJobType = jobType.toLowerCase();
    const words = lowerJobType.split(' ');
    
    let score = 0;
    words.forEach(word => {
      if (lowerTitle.includes(word)) {
        score += 0.3;
      }
    });
    
    // Exact match bonus
    if (lowerTitle.includes(lowerJobType)) {
      score += 0.4;
    }
    
    maxScore = Math.max(maxScore, Math.min(1.0, score));
  });
  
  return maxScore;
}

function extractRequirementsFromContext(html: string, title: string): string[] {
  // Simple extraction - in production, use more sophisticated parsing
  const requirements = ['Relevant experience', 'Strong technical skills', 'Team collaboration'];
  return requirements;
}

function analyzeJobMatches(requestedTypes: string[], foundJobs: any[]) {
  const exactMatches: string[] = [];
  const closeMatches: string[] = [];
  const relatedRoles: string[] = [];
  const recommendations: string[] = [];

  foundJobs.forEach(job => {
    const matchScore = calculateJobMatchScore(job.title, requestedTypes);
    
    if (matchScore >= 0.8) {
      exactMatches.push(job.title);
    } else if (matchScore >= 0.5) {
      closeMatches.push(job.title);
    } else if (matchScore >= 0.3) {
      relatedRoles.push(job.title);
    }
  });

  // Generate recommendations
  if (exactMatches.length === 0) {
    recommendations.push('Consider broadening your search criteria');
  }
  if (closeMatches.length > 0) {
    recommendations.push('Review close matches - they might be good alternatives');
  }
  if (relatedRoles.length > 0) {
    recommendations.push('Explore related roles for potential career transitions');
  }

  return {
    exactMatches,
    closeMatches,
    relatedRoles,
    recommendations,
  };
}