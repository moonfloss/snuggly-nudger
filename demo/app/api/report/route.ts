import { createReportHandler } from 'snuggly-nudger/server';

const reportsApiUrl = process.env.REPORTS_API_URL ?? 'http://localhost:3000';

export const { POST } = createReportHandler({
  projectId: 'snuggly-nudger-demo',
  reportsApiUrl,
});
