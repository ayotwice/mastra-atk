
import { Mastra } from '@mastra/core/mastra';
import { PinoLogger } from '@mastra/loggers';
import { LibSQLStore } from '@mastra/libsql';
import { weatherWorkflow } from './workflows/weather-workflow';
import { coverLetterWorkflow } from './workflows/cover-letter-workflow';
import { resumeTailorWorkflow } from './workflows/resume-tailor-workflow';
import { emailFinderWorkflow } from './workflows/email-finder-workflow';
import { jobFinderWorkflow } from './workflows/job-finder-workflow';
import { weatherAgent } from './agents/weather-agent';
import { coverLetterAgent } from './agents/cover-letter-agent';
import { resumeTailorAgent } from './agents/resume-tailor-agent';
import { emailFinderAgent } from './agents/email-finder-agent';
import { jobFinderAgent } from './agents/job-finder-agent';

export const mastra = new Mastra({
  workflows: { weatherWorkflow, coverLetterWorkflow, resumeTailorWorkflow, emailFinderWorkflow, jobFinderWorkflow },
  agents: { weatherAgent, coverLetterAgent, resumeTailorAgent, emailFinderAgent, jobFinderAgent },
  storage: new LibSQLStore({
    // stores telemetry, evals, ... into memory storage, if it needs to persist, change to file:../mastra.db
    url: ":memory:",
  }),
  logger: new PinoLogger({
    name: 'Mastra',
    level: 'info',
  }),
});
