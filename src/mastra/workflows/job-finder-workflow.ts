import { createStep, createWorkflow } from '@mastra/core/workflows';
import { z } from 'zod';

const searchTargetJobsStep = createStep({
  id: 'search-target-jobs',
  description: 'Search for specific job types within a target organization',
  inputSchema: z.object({
    companyName: z.string(),
    websiteUrl: z.string().optional(),
    jobTypes: z.array(z.string()),
    location: z.string().optional(),
  }),
  outputSchema: z.object({
    searchResults: z.object({
      exactMatches: z.array(z.object({
        title: z.string(),
        jobUrl: z.string(),
        location: z.string().optional(),
        matchScore: z.number(),
        source: z.string(),
      })),
      closeMatches: z.array(z.object({
        title: z.string(),
        jobUrl: z.string(),
        location: z.string().optional(),
        matchScore: z.number(),
        source: z.string(),
      })),
      relatedRoles: z.array(z.object({
        title: z.string(),
        jobUrl: z.string(),
        location: z.string().optional(),
        matchScore: z.number(),
        source: z.string(),
      })),
      totalFound: z.number(),
      searchSummary: z.string(),
    }),
  }),
  execute: async ({ inputData, mastra }) => {
    const agent = mastra?.getAgent('jobFinderAgent');
    if (!agent) {
      throw new Error('Job finder agent not found');
    }

    const jobTypesStr = inputData.jobTypes.join(', ');
    const locationStr = inputData.location ? ` in ${inputData.location}` : '';
    const websiteStr = inputData.websiteUrl ? ` (${inputData.websiteUrl})` : '';

    const prompt = `Please help me find job opportunities at ${inputData.companyName}${websiteStr}.

I'm looking for these types of positions:
${inputData.jobTypes.map(type => `• ${type}`).join('\n')}

${inputData.location ? `Preferred location: ${inputData.location}` : 'Location: Any'}

Please search their official website and careers page for:
1. Exact matches for the job types I specified
2. Close matches or similar roles
3. Related positions I might consider

For each job found, please provide:
- Job title and match score
- Application link
- Location and posting date if available
- Brief description of why it matches my criteria

Also suggest the best strategy for applying to these positions.`;

    const response = await agent.stream([
      {
        role: 'user',
        content: prompt,
      },
    ]);

    let searchSummary = '';
    for await (const chunk of response.textStream) {
      searchSummary += chunk;
    }

    // Mock results for demo (in production, parse agent response)
    const mockResults = {
      exactMatches: inputData.jobTypes.map((type, index) => ({
        title: `Senior ${type}`,
        jobUrl: `https://${inputData.companyName.toLowerCase().replace(/\s+/g, '')}.com/careers/job-${index + 1}`,
        location: inputData.location || 'Remote',
        matchScore: 0.9,
        source: 'Company Website',
      })),
      closeMatches: [
        {
          title: `${inputData.jobTypes[0]} Specialist`,
          jobUrl: `https://${inputData.companyName.toLowerCase().replace(/\s+/g, '')}.com/careers/specialist-role`,
          location: inputData.location || 'Hybrid',
          matchScore: 0.7,
          source: 'Company Website',
        },
      ],
      relatedRoles: [
        {
          title: `Junior ${inputData.jobTypes[0]} Engineer`,
          jobUrl: `https://${inputData.companyName.toLowerCase().replace(/\s+/g, '')}.com/careers/junior-role`,
          location: inputData.location || 'On-site',
          matchScore: 0.5,
          source: 'Company Website',
        },
      ],
      totalFound: inputData.jobTypes.length + 2,
      searchSummary,
    };

    return {
      searchResults: mockResults,
    };
  },
});

const jobFinderWorkflow = createWorkflow({
  id: 'job-finder-workflow',
  inputSchema: z.object({
    companyName: z.string(),
    websiteUrl: z.string().optional(),
    jobTypes: z.array(z.string()),
    location: z.string().optional(),
  }),
  outputSchema: z.object({
    searchResults: z.object({
      exactMatches: z.array(z.object({
        title: z.string(),
        jobUrl: z.string(),
        location: z.string().optional(),
        matchScore: z.number(),
        source: z.string(),
      })),
      closeMatches: z.array(z.object({
        title: z.string(),
        jobUrl: z.string(),
        location: z.string().optional(),
        matchScore: z.number(),
        source: z.string(),
      })),
      relatedRoles: z.array(z.object({
        title: z.string(),
        jobUrl: z.string(),
        location: z.string().optional(),
        matchScore: z.number(),
        source: z.string(),
      })),
      totalFound: z.number(),
      searchSummary: z.string(),
    }),
  }),
})
  .then(searchTargetJobsStep);

jobFinderWorkflow.commit();

export { jobFinderWorkflow };