import { createStep, createWorkflow } from '@mastra/core/workflows';
import { z } from 'zod';

const findCompanyEmailsStep = createStep({
  id: 'find-employee-emails',
  description: 'Find actual employee emails from job description URL',
  inputSchema: z.object({
    jobUrl: z.string(),
  }),
  outputSchema: z.object({
    companyInfo: z.object({
      name: z.string(),
      domain: z.string(),
      website: z.string().optional(),
    }),
    recommendedEmails: z.array(z.object({
      email: z.string(),
      type: z.string(),
      confidence: z.number(),
      purpose: z.string(),
    })),
    contactAdvice: z.string(),
  }),
  execute: async ({ inputData, mastra }) => {
    const agent = mastra?.getAgent('emailFinderAgent');
    if (!agent) {
      throw new Error('Email finder agent not found');
    }

    const prompt = `Please help me find actual employee email addresses for networking and job applications.

Job posting URL: ${inputData.jobUrl}

I need to find:
1. Hiring managers and team leads
2. HR and recruiting staff members
3. Current employees in similar roles
4. Department heads and decision makers

Please provide employee names, their email addresses, job titles, and LinkedIn profiles when available. Include confidence levels and explain which employees are best to contact for networking and job opportunities.`;

    const response = await agent.stream([
      {
        role: 'user',
        content: prompt,
      },
    ]);

    let fullResponse = '';
    for await (const chunk of response.textStream) {
      fullResponse += chunk;
    }

    // Parse response (simplified for demo)
    return {
      companyInfo: {
        name: 'Company Name',
        domain: 'company.com',
        website: 'https://company.com',
      },
      recommendedEmails: [
        {
          email: 'sarah.johnson@company.com',
          type: 'Hiring Manager',
          confidence: 0.9,
          purpose: 'Engineering Manager - best contact for technical roles',
        },
        {
          email: 'mike.chen@company.com',
          type: 'HR Recruiter',
          confidence: 0.8,
          purpose: 'Senior Recruiter - handles technical hiring',
        },
      ],
      contactAdvice: fullResponse,
    };
  },
});

const emailFinderWorkflow = createWorkflow({
  id: 'email-finder-workflow',
  inputSchema: z.object({
    jobUrl: z.string(),
  }),
  outputSchema: z.object({
    companyInfo: z.object({
      name: z.string(),
      domain: z.string(),
      website: z.string().optional(),
    }),
    recommendedEmails: z.array(z.object({
      email: z.string(),
      type: z.string(),
      confidence: z.number(),
      purpose: z.string(),
    })),
    contactAdvice: z.string(),
  }),
})
  .then(findCompanyEmailsStep);

emailFinderWorkflow.commit();

export { emailFinderWorkflow };