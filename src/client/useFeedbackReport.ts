'use client';

import { useId, useMemo, useState } from 'react';
import {
  type FeedbackReportType,
  getBrowserMetadata,
  getDeviceMetadata,
  sanitizeClientInput,
} from './feedbackReportCore';
import { useIsMobile } from './useIsMobile';

/** Shown in `statusText` after a successful `submit()`. */
export const FEEDBACK_REPORT_SUCCESS_MESSAGE = 'Thanks! Your report was sent.';

export interface UseFeedbackReportOptions {
  version: string;
  appMetadata?: Record<string, unknown> | null;
  reportEndpoint?: string;
  onSubmitSuccess?: () => void;
}

export interface UseFeedbackReportResult {
  titleId: string;
  type: FeedbackReportType;
  setType: (t: FeedbackReportType) => void;
  message: string;
  setMessage: (value: string) => void;
  submitting: boolean;
  statusText: string | null;
  includeApp: boolean;
  setIncludeApp: (value: boolean) => void;
  includeBrowser: boolean;
  setIncludeBrowser: (value: boolean) => void;
  includeDevice: boolean;
  setIncludeDevice: (value: boolean) => void;
  showPreview: boolean;
  setShowPreview: (value: boolean) => void;
  togglePreview: () => void;
  isMobile: boolean;
  sanitizedMessage: string;
  canSubmit: boolean;
  remainingChars: number;
  metadata:
    | {
        app?: Record<string, unknown>;
        browser?: Record<string, unknown>;
        device?: Record<string, unknown>;
      }
    | undefined;
  requestBody: Record<string, unknown>;
  previewJson: string;
  hasAppMetadata: boolean;
  submit: () => Promise<void>;
}

export function useFeedbackReport(options: UseFeedbackReportOptions): UseFeedbackReportResult {
  const { version, appMetadata, reportEndpoint = '/api/report', onSubmitSuccess } = options;
  const titleId = useId();
  const [type, setType] = useState<FeedbackReportType>('bug');
  const [message, setMessageRaw] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [includeApp, setIncludeApp] = useState(true);
  const [includeBrowser, setIncludeBrowser] = useState(false);
  const [includeDevice, setIncludeDevice] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const isMobile = useIsMobile();

  const setMessage = (value: string) => setMessageRaw(sanitizeClientInput(value));

  const remainingChars = useMemo(() => 1000 - message.length, [message.length]);
  const sanitizedMessage = useMemo(() => sanitizeClientInput(message).trim(), [message]);

  const metadata = useMemo(() => {
    const parts: {
      app?: Record<string, unknown>;
      browser?: Record<string, unknown>;
      device?: Record<string, unknown>;
    } = {};
    if (includeApp && appMetadata) parts.app = appMetadata;
    if (includeBrowser) parts.browser = getBrowserMetadata();
    if (includeDevice) parts.device = getDeviceMetadata();
    return Object.keys(parts).length > 0 ? parts : undefined;
  }, [includeApp, includeBrowser, includeDevice, appMetadata]);

  const requestBody = useMemo(() => {
    const body: Record<string, unknown> = {
      type,
      message: sanitizedMessage || '(empty)',
      version,
    };
    if (metadata) body.metadata = metadata;
    return body;
  }, [type, sanitizedMessage, version, metadata]);

  const canSubmit = sanitizedMessage.length > 0;
  const previewJson = useMemo(() => JSON.stringify(requestBody, null, 2), [requestBody]);

  const submit = async () => {
    if (!canSubmit || submitting) return;

    setSubmitting(true);
    setStatusText(null);
    const body: Record<string, unknown> = { ...requestBody, message: sanitizedMessage };

    try {
      const res = await fetch(reportEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error('Failed to send');
      setStatusText(FEEDBACK_REPORT_SUCCESS_MESSAGE);
      onSubmitSuccess?.();
    } catch {
      setStatusText('Could not send report. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const togglePreview = () => setShowPreview((p) => !p);

  return {
    titleId,
    type,
    setType,
    message,
    setMessage,
    submitting,
    statusText,
    includeApp,
    setIncludeApp,
    includeBrowser,
    setIncludeBrowser,
    includeDevice,
    setIncludeDevice,
    showPreview,
    setShowPreview,
    togglePreview,
    isMobile,
    sanitizedMessage,
    canSubmit,
    remainingChars,
    metadata,
    requestBody,
    previewJson,
    hasAppMetadata: !!appMetadata,
    submit,
  };
}
