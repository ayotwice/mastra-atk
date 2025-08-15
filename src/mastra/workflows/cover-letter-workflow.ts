import { createStep, createWorkflow } from '@mastra/core/workflows';
import { z } from 'zod';

const generateCoverLetterStep = createStep({
  id: 'generate-cover-letter',
  description: 'Generate personalized cover letter from resume and job URL',
  inputSchema: z.object({
    resumeText: z.string(),
    jobUrl: z.string(),
  }),
  outputSchema: z.object({
    coverLetter: z.string(),
  }),
  execute: async ({ inputData, mastra }) => {
    const agent = mastra?.getAgent('coverLetterAgent');
    if (!agent) {
      throw new Error('Cover letter agent not found');
    }

    const prompt = `I need help creating a cover letter. Here's my resume:

${inputData.resumeText}

And here's the job I'm applying for: ${inputData.jobUrl}

Please create a personalized cover letter for this position.`;

    const response = await agent.stream([
      {
        role: 'user',
        content: prompt,
      },
    ]);

    let coverLetter = '';
    for await (const chunk of response.textStream) {
      coverLetter += chunk;
    }

    return {
      coverLetter,
    };
  },
});

const coverLetterWorkflow = createWorkflow({
  id: 'cover-letter-workflow',
  inputSchema: z.object({
    resumeText: z.string(),
    jobUrl: z.string(),
  }),
  outputSchema: z.object({
    coverLetter: z.string(),
  }),
})
  .then(generateCoverLetterStep);

coverLetterWorkflow.commit();

export { coverLetterWorkflow };