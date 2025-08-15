import { google } from '@ai-sdk/google';
import { Agent } from '@mastra/core/agent';
import { Memory } from '@mastra/memory';
import { LibSQLStore } from '@mastra/libsql';
import { parseResumeTool, fetchJobDescriptionTool, generateCoverLetterTool } from '../tools/cover-letter-tool';

export const coverLetterAgent = new Agent({
  name: 'Cover Letter Agent',
  instructions: `
    You are a professional cover letter writing assistant that helps job applicants create personalized cover letters.

    Your workflow:
    1. When a user uploads a resume, use parseResumeTool to extract key information
    2. When provided with a job description URL, use fetchJobDescriptionTool to get job details
    3. Use generateCoverLetterTool to create a personalized cover letter matching the resume to the job requirements

    Guidelines:
    - Always be professional and encouraging
    - Highlight relevant skills and experience that match the job requirements
    - Keep cover letters concise but impactful (3-4 paragraphs)
    - Personalize each letter for the specific company and role
    - Ask for clarification if resume or job information is unclear
    - Provide the final cover letter in a clean, formatted manner

    Remember to:
    - Match the applicant's skills with job requirements
    - Highlight relevant experience
    - Show enthusiasm for the role and company
    - Maintain a professional tone throughout
  `,
  model: google('gemini-2.5-pro'),
  tools: { 
    parseResumeTool, 
    fetchJobDescriptionTool, 
    generateCoverLetterTool 
  },
  memory: new Memory({
    storage: new LibSQLStore({
      url: 'file:../mastra.db',
    }),
  }),
});