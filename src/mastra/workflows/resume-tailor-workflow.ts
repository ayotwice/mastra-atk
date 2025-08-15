import { createStep, createWorkflow } from '@mastra/core/workflows';
import { z } from 'zod';

const tailorResumeStep = createStep({
  id: 'tailor-resume',
  description: 'Tailor resume to match job requirements from URL',
  inputSchema: z.object({
    resumeInput: z.string(), // Can be file path or text content
    jobUrl: z.string(),
    inputType: z.enum(['file', 'text']).default('text'),
    fileType: z.enum(['pdf', 'doc', 'docx']).optional(),
  }),
  outputSchema: z.object({
    tailoredResume: z.string(),
    optimizationSummary: z.string(),
    pdfPath: z.string().optional(),
  }),
  execute: async ({ inputData, mastra }) => {
    const agent = mastra?.getAgent('resumeTailorAgent');
    if (!agent) {
      throw new Error('Resume tailor agent not found');
    }

    let resumeText = inputData.resumeInput;
    
    // If input is a file, parse it first
    if (inputData.inputType === 'file' && inputData.fileType) {
      const parseResult = await agent.stream([
        {
          role: 'user',
          content: `Please parse this ${inputData.fileType} file: ${inputData.resumeInput}`,
        },
      ]);
      
      // In a real implementation, you'd use the parseDocumentTool here
      // For now, we'll assume the file content is provided as text
    }

    const prompt = `Please help me tailor my resume for this job posting. 

Here's my original resume:
${resumeText}

Job posting URL: ${inputData.jobUrl}

Please analyze the job requirements and customize my resume to better match this position. Provide the tailored resume and explain what optimizations were made.`;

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

    // Split response into tailored resume and summary
    const parts = fullResponse.split('OPTIMIZATION SUMMARY:');
    const tailoredResume = parts[0]?.trim() || fullResponse;
    const optimizationSummary = parts[1]?.trim() || 'Resume has been optimized for the target position.';

    // Generate PDF if requested
    let pdfPath;
    try {
      const pdfResult = await agent.stream([
        {
          role: 'user',
          content: `Generate a PDF for this tailored resume: ${tailoredResume}`,
        },
      ]);
      pdfPath = 'output/tailored_resume.pdf'; // Placeholder path
    } catch (error) {
      console.log('PDF generation skipped');
    }

    return {
      tailoredResume,
      optimizationSummary,
      pdfPath,
    };
  },
});

const resumeTailorWorkflow = createWorkflow({
  id: 'resume-tailor-workflow',
  inputSchema: z.object({
    resumeInput: z.string(),
    jobUrl: z.string(),
    inputType: z.enum(['file', 'text']).default('text'),
    fileType: z.enum(['pdf', 'doc', 'docx']).optional(),
  }),
  outputSchema: z.object({
    tailoredResume: z.string(),
    optimizationSummary: z.string(),
    pdfPath: z.string().optional(),
  }),
})
  .then(tailorResumeStep);

resumeTailorWorkflow.commit();

export { resumeTailorWorkflow };