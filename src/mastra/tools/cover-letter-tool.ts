import { createTool } from '@mastra/core/tools';
import { z } from 'zod';

export const parseResumeTool = createTool({
  id: 'parse-resume',
  description: 'Extract key information from resume text',
  inputSchema: z.object({
    resumeText: z.string().describe('The resume content as text'),
  }),
  outputSchema: z.object({
    name: z.string(),
    email: z.string().optional(),
    phone: z.string().optional(),
    skills: z.array(z.string()),
    experience: z.array(z.object({
      title: z.string(),
      company: z.string(),
      duration: z.string().optional(),
      description: z.string().optional(),
    })),
    education: z.array(z.object({
      degree: z.string(),
      institution: z.string(),
      year: z.string().optional(),
    })),
  }),
  execute: async ({ context }) => {
    return parseResumeContent(context.resumeText);
  },
});

export const fetchJobDescriptionTool = createTool({
  id: 'fetch-job-description',
  description: 'Fetch job description from a URL',
  inputSchema: z.object({
    url: z.string().describe('URL of the job posting'),
  }),
  outputSchema: z.object({
    title: z.string(),
    company: z.string(),
    description: z.string(),
    requirements: z.array(z.string()),
    responsibilities: z.array(z.string()),
  }),
  execute: async ({ context }) => {
    return await fetchJobDescription(context.url);
  },
});

export const generateCoverLetterTool = createTool({
  id: 'generate-cover-letter',
  description: 'Generate a personalized cover letter based on resume and job description',
  inputSchema: z.object({
    resumeData: z.object({
      name: z.string(),
      email: z.string().optional(),
      phone: z.string().optional(),
      skills: z.array(z.string()),
      experience: z.array(z.object({
        title: z.string(),
        company: z.string(),
        duration: z.string().optional(),
        description: z.string().optional(),
      })),
      education: z.array(z.object({
        degree: z.string(),
        institution: z.string(),
        year: z.string().optional(),
      })),
    }),
    jobData: z.object({
      title: z.string(),
      company: z.string(),
      description: z.string(),
      requirements: z.array(z.string()),
      responsibilities: z.array(z.string()),
    }),
  }),
  outputSchema: z.object({
    coverLetter: z.string(),
    matchingSkills: z.array(z.string()),
    relevantExperience: z.array(z.string()),
  }),
  execute: async ({ context }) => {
    return generateCoverLetter(context.resumeData, context.jobData);
  },
});

function parseResumeContent(resumeText: string) {
  // Simple parsing logic - in production, you'd use more sophisticated NLP
  const lines = resumeText.split('\n').filter(line => line.trim());
  
  const name = extractName(lines);
  const email = extractEmail(resumeText);
  const phone = extractPhone(resumeText);
  const skills = extractSkills(resumeText);
  const experience = extractExperience(resumeText);
  const education = extractEducation(resumeText);

  return {
    name,
    email,
    phone,
    skills,
    experience,
    education,
  };
}

async function fetchJobDescription(url: string) {
  try {
    const response = await fetch(url);
    const html = await response.text();
    
    // Simple HTML parsing - in production, use a proper HTML parser
    const title = extractFromHTML(html, /<title[^>]*>([^<]+)<\/title>/i) || 'Job Position';
    const company = extractCompanyFromHTML(html);
    const description = extractJobDescriptionFromHTML(html);
    const requirements = extractRequirementsFromHTML(html);
    const responsibilities = extractResponsibilitiesFromHTML(html);

    return {
      title,
      company,
      description,
      requirements,
      responsibilities,
    };
  } catch (error) {
    throw new Error(`Failed to fetch job description: ${error}`);
  }
}

function generateCoverLetter(resumeData: any, jobData: any) {
  const matchingSkills = findMatchingSkills(resumeData.skills, jobData.requirements);
  const relevantExperience = findRelevantExperience(resumeData.experience, jobData.responsibilities);
  
  const coverLetter = `Dear Hiring Manager,

I am writing to express my strong interest in the ${jobData.title} position at ${jobData.company}. With my background in ${resumeData.experience[0]?.title || 'relevant field'} and expertise in ${matchingSkills.slice(0, 3).join(', ')}, I am confident I would be a valuable addition to your team.

${relevantExperience.length > 0 ? `In my previous role as ${resumeData.experience[0]?.title} at ${resumeData.experience[0]?.company}, I ${relevantExperience[0]}. This experience has prepared me well for the responsibilities outlined in your job posting.` : ''}

My technical skills in ${matchingSkills.join(', ')} align perfectly with your requirements. I am particularly excited about the opportunity to contribute to ${jobData.company}'s mission and would welcome the chance to discuss how my experience can benefit your team.

Thank you for considering my application. I look forward to hearing from you.

Sincerely,
${resumeData.name}${resumeData.email ? `\n${resumeData.email}` : ''}${resumeData.phone ? `\n${resumeData.phone}` : ''}`;

  return {
    coverLetter,
    matchingSkills,
    relevantExperience,
  };
}

// Helper functions
function extractName(lines: string[]): string {
  return lines[0]?.trim() || 'Applicant';
}

function extractEmail(text: string): string | undefined {
  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  return emailMatch?.[0];
}

function extractPhone(text: string): string | undefined {
  const phoneMatch = text.match(/[\+]?[1-9]?[\d\s\-\(\)]{10,}/);
  return phoneMatch?.[0];
}

function extractSkills(text: string): string[] {
  const skillsSection = text.match(/(?:skills|technologies|technical skills)[:\s]*(.*?)(?:\n\n|\n[A-Z]|$)/is);
  if (!skillsSection) return [];
  
  return skillsSection[1]
    .split(/[,\n•\-]/)
    .map(skill => skill.trim())
    .filter(skill => skill.length > 0);
}

function extractExperience(text: string): any[] {
  const experienceSection = text.match(/(?:experience|work history)[:\s]*(.*?)(?:\n\n[A-Z]|education|$)/is);
  if (!experienceSection) return [];
  
  const experiences = experienceSection[1].split(/\n(?=[A-Z])/);
  return experiences.map(exp => {
    const lines = exp.trim().split('\n');
    return {
      title: lines[0] || '',
      company: lines[1] || '',
      duration: lines[2] || '',
      description: lines.slice(3).join(' ') || '',
    };
  }).filter(exp => exp.title);
}

function extractEducation(text: string): any[] {
  const educationSection = text.match(/education[:\s]*(.*?)(?:\n\n[A-Z]|$)/is);
  if (!educationSection) return [];
  
  const educations = educationSection[1].split(/\n(?=[A-Z])/);
  return educations.map(edu => {
    const lines = edu.trim().split('\n');
    return {
      degree: lines[0] || '',
      institution: lines[1] || '',
      year: lines[2] || '',
    };
  }).filter(edu => edu.degree);
}

function extractFromHTML(html: string, regex: RegExp): string | null {
  const match = html.match(regex);
  return match ? match[1].trim() : null;
}

function extractCompanyFromHTML(html: string): string {
  return extractFromHTML(html, /company[^>]*>([^<]+)/i) || 'Company';
}

function extractJobDescriptionFromHTML(html: string): string {
  const description = extractFromHTML(html, /<div[^>]*class[^>]*description[^>]*>(.*?)<\/div>/is);
  return description ? description.replace(/<[^>]*>/g, '').trim() : 'Job description not available';
}

function extractRequirementsFromHTML(html: string): string[] {
  const requirements = extractFromHTML(html, /requirements[^>]*>(.*?)<\/(?:ul|div)/is);
  if (!requirements) return [];
  
  return requirements
    .split(/<li[^>]*>|•|\n/)
    .map(req => req.replace(/<[^>]*>/g, '').trim())
    .filter(req => req.length > 0);
}

function extractResponsibilitiesFromHTML(html: string): string[] {
  const responsibilities = extractFromHTML(html, /responsibilities[^>]*>(.*?)<\/(?:ul|div)/is);
  if (!responsibilities) return [];
  
  return responsibilities
    .split(/<li[^>]*>|•|\n/)
    .map(resp => resp.replace(/<[^>]*>/g, '').trim())
    .filter(resp => resp.length > 0);
}

function findMatchingSkills(resumeSkills: string[], jobRequirements: string[]): string[] {
  const matches: string[] = [];
  const lowerResumeSkills = resumeSkills.map(skill => skill.toLowerCase());
  
  jobRequirements.forEach(req => {
    lowerResumeSkills.forEach((skill, index) => {
      if (req.toLowerCase().includes(skill) || skill.includes(req.toLowerCase())) {
        matches.push(resumeSkills[index]);
      }
    });
  });
  
  return [...new Set(matches)];
}

function findRelevantExperience(experiences: any[], responsibilities: string[]): string[] {
  return experiences
    .map(exp => exp.description)
    .filter(desc => desc && desc.length > 0)
    .slice(0, 2);
}