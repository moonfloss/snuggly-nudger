# Demo App

This Next.js app demonstrates `snuggly-nudger` end-to-end, for anyone who would rather see the thing working than read one more abstract architecture paragraph:

- `useVersionPoll` + `UpdateAvailableToast`
- `FeedbackModal` client submission
- `createVersionHandler` on `/api/version`
- `createReportHandler` on `/api/report`
- a mock upstream reports endpoint at `/api/reports`

## Run

```bash
npm install
npm run dev
```

Open <http://localhost:3000> and click around. Say "wOoO". Write about it in your diary.

## Monorepo note

This demo keeps its own `package-lock.json` next to the library root lockfile. `outputFileTracingRoot` in `next.config.mjs` points at the demo folder so Next.js file tracing does not get weird about the parent package. A little extra configuration now saves future muttering.

## Optional Env

If you want to point the report proxy to a different service, set:

`REPORTS_API_URL=https://your-service.example.com`

Otherwise it defaults to `http://localhost:3000` and uses the local mock endpoint, which is ideal for proving the wiring works before introducing another moving part.
