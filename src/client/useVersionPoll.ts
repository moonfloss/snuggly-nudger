import { useEffect, useRef, useState } from 'react';

const DEFAULT_POLL_INTERVAL_MS = 5 * 60 * 1000;

export interface UseVersionPollOptions {
  apiPath?: string;
  pollIntervalMs?: number;
}

export function useVersionPoll(
  currentVersion: string,
  options: UseVersionPollOptions = {}
): {
  updateAvailable: string | null;
  dismissUpdate: () => void;
} {
  const [updateAvailable, setUpdateAvailable] = useState<string | null>(null);
  const dismissedVersionRef = useRef<string | null>(null);
  const apiPath = options.apiPath ?? '/api/version';
  const pollIntervalMs = options.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS;

  useEffect(() => {
    if (typeof window === 'undefined') return;

    let abortController: AbortController | null = null;

    const check = async () => {
      if (document.visibilityState === 'hidden') return;

      abortController?.abort();
      abortController = new AbortController();
      const { signal } = abortController;

      try {
        const base = window.location.origin;
        const res = await fetch(`${base}${apiPath}`, { cache: 'no-store', signal });
        if (!res.ok) return;
        const data = (await res.json()) as { version?: string };
        const deployed = data.version?.trim();
        if (!deployed) return;
        const current = currentVersion.trim();

        if (!current || deployed === current) {
          setUpdateAvailable(null);
          return;
        }
        if (dismissedVersionRef.current !== deployed) {
          setUpdateAvailable(deployed);
        }
      } catch (err) {
        const aborted =
          (err instanceof DOMException && err.name === 'AbortError') ||
          (typeof err === 'object' &&
            err !== null &&
            'name' in err &&
            (err as { name: string }).name === 'AbortError');
        if (aborted) return;
        // ignore other network errors
      }
    };

    void check();
    const id = setInterval(() => {
      if (document.visibilityState !== 'hidden') {
        void check();
      }
    }, pollIntervalMs);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void check();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      abortController?.abort();
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [apiPath, currentVersion, pollIntervalMs]);

  const dismissUpdate = () => {
    dismissedVersionRef.current = updateAvailable;
    setUpdateAvailable(null);
  };

  return { updateAvailable, dismissUpdate };
}
