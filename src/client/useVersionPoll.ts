import { useEffect, useRef, useState } from 'react';

const DEFAULT_POLL_INTERVAL_MS = 5 * 60 * 1000;

export interface UseVersionPollSystemNotificationOptions {
  title?: string;
  body?: (deployedVersion: string) => string;
  /** Only fire when the tab is in the background (`hidden`). Default avoids doubling an in-app toast while the user is looking at the page. */
  when?: 'hidden' | 'always';
}

export interface UseVersionPollOptions {
  apiPath?: string;
  pollIntervalMs?: number;
  /**
   * When true, continue polling while the tab is in the background. Default: false, unless `systemNotification` is set
   * (background polling is needed to detect an update and show a system notification while the tab is hidden).
   */
  pollWhileHidden?: boolean;
  /**
   * Called once each time a new deployed version is detected (yours differs, not dismissed for that build).
   * Use for custom toasts, analytics, or in-app banners without using `UpdateAvailableToast`.
   */
  onUpdateAvailable?: (deployedVersion: string) => void;
  /**
   * Show a browser/OS notification when an update is detected. Requires `Notification.permission === 'granted'`
   * (typically call `Notification.requestPermission()` from a click handler in your app first).
   */
  systemNotification?: boolean | UseVersionPollSystemNotificationOptions;
}

function resolveSystemNotification(
  systemNotification: boolean | UseVersionPollSystemNotificationOptions,
  deployed: string
): { title: string; body: string; when: 'hidden' | 'always' } {
  const o = typeof systemNotification === 'object' ? systemNotification : {};
  return {
    title: o.title ?? 'Update available',
    body: o.body?.(deployed) ?? `v${deployed} is deployed. Refresh to get the latest.`,
    when: typeof systemNotification === 'object' ? (o.when ?? 'hidden') : 'hidden',
  };
}

function maybeShowSystemNotification(
  systemNotification: boolean | UseVersionPollSystemNotificationOptions | undefined,
  deployed: string
): void {
  if (!systemNotification || typeof Notification === 'undefined') return;
  if (Notification.permission !== 'granted') return;

  const { title, body, when } = resolveSystemNotification(systemNotification, deployed);
  if (
    when === 'hidden' &&
    typeof document !== 'undefined' &&
    document.visibilityState !== 'hidden'
  ) {
    return;
  }

  try {
    new Notification(title, { body });
  } catch {
    // Invalid options or unsupported environment
  }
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
  const lastNotifiedVersionRef = useRef<string | null>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const apiPath = options.apiPath ?? '/api/version';
  const pollIntervalMs = options.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS;

  useEffect(() => {
    if (typeof window === 'undefined') return;

    let abortController: AbortController | null = null;

    const check = async () => {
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
          lastNotifiedVersionRef.current = null;
          setUpdateAvailable(null);
          return;
        }
        if (dismissedVersionRef.current !== deployed) {
          setUpdateAvailable(deployed);
          if (lastNotifiedVersionRef.current !== deployed) {
            lastNotifiedVersionRef.current = deployed;
            const { onUpdateAvailable, systemNotification } = optionsRef.current;
            onUpdateAvailable?.(deployed);
            maybeShowSystemNotification(systemNotification, deployed);
          }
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
      const { pollWhileHidden, systemNotification } = optionsRef.current;
      const allowHidden =
        pollWhileHidden ?? (systemNotification !== undefined && !!systemNotification);
      if (!allowHidden && document.visibilityState === 'hidden') return;
      void check();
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
