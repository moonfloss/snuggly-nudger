'use client';

import { useMemo, useState } from 'react';
import { FeedbackModal, UpdateAvailableToast, useVersionPoll } from 'snuggly-nudger/client';

const appVersion = process.env.NEXT_PUBLIC_APP_VERSION ?? '0.1.0';

export function DemoClient() {
  const [showFeedback, setShowFeedback] = useState(false);
  const [fakeRoute, setFakeRoute] = useState('/dashboard');
  const [manualUpdateVersion, setManualUpdateVersion] = useState<string | null>(null);
  const { updateAvailable, dismissUpdate } = useVersionPoll(appVersion, {
    apiPath: '/api/version',
    pollIntervalMs: 20_000,
  });
  const activeUpdateVersion = manualUpdateVersion ?? updateAvailable;

  const appMetadata = useMemo(
    () => ({
      route: fakeRoute,
      featureFlag: 'demo-notifications',
      timestamp: new Date().toISOString(),
    }),
    [fakeRoute]
  );

  return (
    <>
      {activeUpdateVersion ? (
        <UpdateAvailableToast
          deployedVersion={activeUpdateVersion}
          onRefresh={() => window.location.reload()}
          onDismiss={() => {
            setManualUpdateVersion(null);
            dismissUpdate();
          }}
        />
      ) : null}

      <main>
        <h1>snuggly-nudger demo</h1>
        <p>
          This page demonstrates update polling and feedback/bug report submission using local API
          routes.
        </p>

        <div className="card">
          <p>
            <strong>Current app version:</strong> {appVersion}
          </p>
          <p>
            <strong>Current route metadata:</strong> {fakeRoute}
          </p>

          <div className="row">
            <button type="button" onClick={() => setFakeRoute('/dashboard')}>
              Route: /dashboard
            </button>
            <button type="button" onClick={() => setFakeRoute('/settings/profile')}>
              Route: /settings/profile
            </button>
            <button type="button" onClick={() => setShowFeedback(true)}>
              Open Feedback Modal
            </button>
            <button type="button" onClick={() => setManualUpdateVersion('9.9.9-demo')}>
              Trigger Version Toast
            </button>
          </div>
        </div>
      </main>

      {showFeedback ? (
        <FeedbackModal
          version={appVersion}
          appMetadata={appMetadata}
          appMetadataLabel="App Context"
          reportEndpoint="/api/report"
          onClose={() => setShowFeedback(false)}
        />
      ) : null}
    </>
  );
}
