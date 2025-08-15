import { createTool } from '@mastra/core/tools';
import { z } from 'zod';

export const analyzeJobRequirementsTool = createTool({
  id: 'analyze-job-requirements',
  description: 'Extract key requirements and keywords from job description URL',
  inputSchema: z.object({
    jobUrl: z.string().describe('URL of the job posting'),
  }),
  outputSchema: z.object({
    title: z.string(),
    company: z.string(),
    keySkills: z.array(z.string()),
    requirements: z.array(z.string()),
    keywords: z.array(z.string()),
    experienceLevel: z.string(),
  }),
  execute: async ({ context }) => {
    return await analyzeJobFromUrl(context.jobUrl);
  },
});

export const tailorResumeTool = createTool({
  id: 'tailor-resume',
  description: 'Customize resume content to match job requirements',
  inputSchema: z.object({
    originalResume: z.string(),
    jobAnalysis: z.object({
      title: z.string(),
      company: z.string(),
      keySkills: z.array(z.string()),
      requirements: z.array(z.string()),
      keywords: z.array(z.string()),
      experienceLevel: z.string(),
    }),
  }),
  outputSchema: z.object({
    tailoredResume: z.string(),
    addedKeywords: z.array(z.string()),
    highlightedSkills: z.array(z.string()),
    optimizationTips: z.array(z.string()),
  }),
  execute: async ({ context }) => {
    return tailorResumeContent(context.originalResume, context.jobAnalysis);
  },
});

async function analyzeJobFromUrl(jobUrl: string) {
  try {
    const response = await fetch(jobUrl);
    const html = await response.text();
    
    const title = extractFromHTML(html, /<title[^>]*>([^<]+)<\/title>/i) || 'Job Position';
    const company = extractCompanyFromHTML(html);
    const jobText = extractJobTextFromHTML(html);
    
    const keySkills = extractSkillsFromText(jobText);
    const requirements = extractRequirementsFromText(jobText);
    const keywords = extractKeywordsFromText(jobText);
    const experienceLevel = extractExperienceLevel(jobText);

    return {
      title,
      company,
      keySkills,
      requirements,
      keywords,
      experienceLevel,
    };
  } catch (error) {
    throw new Error(`Failed to analyze job: ${error}`);
  }
}

function tailorResumeContent(originalResume: string, jobAnalysis: any) {
  const sections = parseResumeIntoSections(originalResume);
  const addedKeywords: string[] = [];
  const highlightedSkills: string[] = [];
  const optimizationTips: string[] = [];

  // Tailor each section
  const tailoredSections = {
    header: sections.header,
    summary: tailorSummary(sections.summary, jobAnalysis, addedKeywords),
    skills: tailorSkills(sections.skills, jobAnalysis, highlightedSkills),
    experience: tailorExperience(sections.experience, jobAnalysis, addedKeywords),
    education: sections.education,
  };

  const tailoredResume = reconstructResume(tailoredSections);
  
  // Generate optimization tips
  if (jobAnalysis.keySkills.length > highlightedSkills.length) {
    optimizationTips.push('Consider adding more relevant technical skills to match job requirements');
  }
  if (addedKeywords.length < 5) {
    optimizationTips.push('Include more industry keywords from the job description');
  }

  return {
    tailoredResume,
    addedKeywords,
    highlightedSkills,
    optimizationTips,
  };
}

// Helper functions
function extractFromHTML(html: string, regex: RegExp): string | null {
  const match = html.match(regex);
  return match ? match[1].trim() : null;
}

function extractCompanyFromHTML(html: string): string {
  return extractFromHTML(html, /company[^>]*>([^<]+)/i) || 'Company';
}

function extractJobTextFromHTML(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function extractSkillsFromText(text: string): string[] {
  const skillPatterns = [
    /javascript|python|java|react|node\.?js|angular|vue|typescript|html|css|sql|aws|docker|kubernetes/gi,
  ];
  const skills: string[] = [];
  skillPatterns.forEach(pattern => {
    const matches = text.match(pattern) || [];
    skills.push(...matches.map(s => s.toLowerCase()));
  });
  return [...new Set(skills)];
}

function extractRequirementsFromText(text: string): string[] {
  const reqSection = text.match(/requirements?[:\s]*(.*?)(?:responsibilities|qualifications|$)/is);
  if (!reqSection) return [];
  
  return reqSection[1]
    .split(/[•\n\-]/)
    .map(req => req.trim())
    .filter(req => req.length > 10)
    .slice(0, 8);
}

function extractKeywordsFromText(text: string): string[] {
  const keywords = text.match(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\b/g) || [];
  return [...new Set(keywords.slice(0, 15))];
}

function extractExperienceLevel(text: string): string {
  if (/senior|lead|principal/i.test(text)) return 'Senior';
  if (/junior|entry|graduate/i.test(text)) return 'Junior';
  return 'Mid-level';
}

function parseResumeIntoSections(resume: string) {
  const sections = {
    header: '',
    summary: '',
    skills: '',
    experience: '',
    education: '',
  };

  const lines = resume.split('\n');
  let currentSection = 'header';
  
  lines.forEach(line => {
    const lowerLine = line.toLowerCase();
    if (lowerLine.includes('summary') || lowerLine.includes('objective')) {
      currentSection = 'summary';
    } else if (lowerLine.includes('skill')) {
      currentSection = 'skills';
    } else if (lowerLine.includes('experience') || lowerLine.includes('work')) {
      currentSection = 'experience';
    } else if (lowerLine.includes('education')) {
      currentSection = 'education';
    } else {
      sections[currentSection as keyof typeof sections] += line + '\n';
    }
  });

  return sections;
}

function tailorSummary(summary: string, jobAnalysis: any, addedKeywords: string[]): string {
  let tailored = summary;
  
  // Add relevant keywords to summary
  jobAnalysis.keywords.slice(0, 3).forEach((keyword: string) => {
    if (!summary.toLowerCase().includes(keyword.toLowerCase())) {
      tailored = tailored.replace(/\.$/, `, with expertise in ${keyword}.`);
      addedKeywords.push(keyword);
    }
  });

  return tailored;
}

function tailorSkills(skills: string, jobAnalysis: any, highlightedSkills: string[]): string {
  const skillLines = skills.split('\n');
  const jobSkills = jobAnalysis.keySkills.map((s: string) => s.toLowerCase());
  
  // Prioritize matching skills
  const prioritizedSkills = skillLines.sort((a, b) => {
    const aMatches = jobSkills.some(js => a.toLowerCase().includes(js));
    const bMatches = jobSkills.some(js => b.toLowerCase().includes(js));
    if (aMatches && !bMatches) return -1;
    if (!aMatches && bMatches) return 1;
    return 0;
  });

  // Track highlighted skills
  prioritizedSkills.forEach(skill => {
    jobSkills.forEach(jobSkill => {
      if (skill.toLowerCase().includes(jobSkill)) {
        highlightedSkills.push(jobSkill);
      }
    });
  });

  return prioritizedSkills.join('\n');
}

function tailorExperience(experience: string, jobAnalysis: any, addedKeywords: string[]): string {
  let tailored = experience;
  
  // Add relevant keywords to experience descriptions
  jobAnalysis.keywords.slice(0, 2).forEach((keyword: string) => {
    if (!experience.toLowerCase().includes(keyword.toLowerCase())) {
      tailored = tailored.replace(/(\n•[^\n]+)/, `$1 utilizing ${keyword}`);
      addedKeywords.push(keyword);
    }
  });

  return tailored;
}

function reconstructResume(sections: any): string {
  return `${sections.header}

PROFESSIONAL SUMMARY
${sections.summary}

TECHNICAL SKILLS
${sections.skills}

PROFESSIONAL EXPERIENCE
${sections.experience}

EDUCATION
${sections.education}`;
}