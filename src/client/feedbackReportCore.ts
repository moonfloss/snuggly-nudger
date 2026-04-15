export const FEEDBACK_REPORT_TYPES = ['feedback', 'bug', 'other'] as const;
export type FeedbackReportType = (typeof FEEDBACK_REPORT_TYPES)[number];

export function getBrowserMetadata(): Record<string, unknown> {
  if (typeof navigator === 'undefined') return {};
  const isMobile =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 640px)').matches
      : false;
  return {
    userAgent: navigator.userAgent,
    language: navigator.language,
    languages: Array.isArray(navigator.languages) ? [...navigator.languages] : [],
    platform: navigator.platform,
    isMobile,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
  };
}

export function getDeviceMetadata(): Record<string, unknown> {
  if (typeof window === 'undefined' || typeof screen === 'undefined') return {};
  return {
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
    screenWidth: screen.width,
    screenHeight: screen.height,
    devicePixelRatio: window.devicePixelRatio ?? 1,
  };
}

export function sanitizeClientInput(value: string): string {
  const withoutControl = Array.from(value)
    .filter((ch) => {
      const code = ch.codePointAt(0) ?? 0;
      return code >= 32 && code !== 127;
    })
    .join('');
  return withoutControl.slice(0, 1000);
}
