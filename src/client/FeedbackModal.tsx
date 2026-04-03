import { useMemo, useState } from 'react';
import { ModalCloseButton } from './ModalCloseButton';
import { useIsMobile } from './useIsMobile';

type FeedbackType = 'feedback' | 'bug' | 'other';

export interface FeedbackModalProps {
  version: string;
  appMetadata?: Record<string, unknown> | null;
  appMetadataLabel?: string;
  reportEndpoint?: string;
  onClose: () => void;
}

function getBrowserMetadata(): Record<string, unknown> {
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

function getDeviceMetadata(): Record<string, unknown> {
  if (typeof window === 'undefined' || typeof screen === 'undefined') return {};
  return {
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
    screenWidth: screen.width,
    screenHeight: screen.height,
    devicePixelRatio: window.devicePixelRatio ?? 1,
  };
}

function sanitizeClientInput(value: string): string {
  const withoutControl = Array.from(value)
    .filter((ch) => {
      const code = ch.codePointAt(0) ?? 0;
      return code >= 32 && code !== 127;
    })
    .join('');
  return withoutControl.slice(0, 1000);
}

export function FeedbackModal({
  version,
  appMetadata,
  appMetadataLabel = 'App',
  reportEndpoint = '/api/report',
  onClose,
}: FeedbackModalProps) {
  const [type, setType] = useState<FeedbackType>('bug');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [includeApp, setIncludeApp] = useState(true);
  const [includeBrowser, setIncludeBrowser] = useState(false);
  const [includeDevice, setIncludeDevice] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const isMobile = useIsMobile();
  const remaining = useMemo(() => 1000 - message.length, [message.length]);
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
      setStatusText('Thanks! Your report was sent.');
      setTimeout(() => onClose(), 700);
    } catch {
      setStatusText('Could not send report. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const previewJson = JSON.stringify(requestBody, null, 2);
  const codeBlockStyle = {
    margin: 0,
    fontSize: 11,
    fontFamily: '"Courier New", monospace' as const,
    color: '#ccc',
    whiteSpace: 'pre-wrap' as const,
    wordBreak: 'break-all' as const,
  };
  const modalContent = (
    <>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 14,
        }}
      >
        <span
          id="snuggly-nudger-feedback-title"
          style={{ color: '#00ffcc', fontSize: 14, fontWeight: 'bold' }}
        >
          Send report
        </span>
        <ModalCloseButton onClick={onClose} ariaLabel="Close feedback form" />
      </div>

      <fieldset style={{ border: 'none', margin: 0, padding: 0, marginBottom: 12 }}>
        <legend style={{ fontSize: 11, color: '#789', marginBottom: 8 }}>Type</legend>
        <label style={{ display: 'block', fontSize: 12, color: '#bbb', marginBottom: 6 }}>
          <input
            type="radio"
            name="feedback-type"
            value="feedback"
            checked={type === 'feedback'}
            onChange={() => setType('feedback')}
            style={{ marginRight: 8 }}
          />
          Feedback
        </label>
        <label style={{ display: 'block', fontSize: 12, color: '#bbb', marginBottom: 6 }}>
          <input
            type="radio"
            name="feedback-type"
            value="bug"
            checked={type === 'bug'}
            onChange={() => setType('bug')}
            style={{ marginRight: 8 }}
          />
          Bug report
        </label>
        <label style={{ display: 'block', fontSize: 12, color: '#bbb' }}>
          <input
            type="radio"
            name="feedback-type"
            value="other"
            checked={type === 'other'}
            onChange={() => setType('other')}
            style={{ marginRight: 8 }}
          />
          Other (explain)
        </label>
      </fieldset>

      <textarea
        value={message}
        onChange={(e) => setMessage(sanitizeClientInput(e.target.value))}
        placeholder={type === 'other' ? 'Please explain...' : 'Tell us what happened...'}
        maxLength={1000}
        rows={7}
        style={{
          width: '100%',
          resize: 'vertical',
          minHeight: 110,
          background: '#080810',
          border: '1px solid #2a2a50',
          color: '#ccc',
          borderRadius: 6,
          padding: 10,
          fontFamily: 'inherit',
          fontSize: 12,
          boxSizing: 'border-box',
          outline: 'none',
        }}
      />

      <div style={{ marginTop: 12, marginBottom: 8 }}>
        <div style={{ fontSize: 11, color: '#789', marginBottom: 8 }}>
          Include Data for Debugging Purposes (Optional):
        </div>
        {appMetadata && (
          <label style={{ display: 'block', fontSize: 12, color: '#bbb', marginBottom: 6 }}>
            <input
              type="checkbox"
              checked={includeApp}
              onChange={(e) => setIncludeApp(e.target.checked)}
              style={{ marginRight: 8 }}
            />
            {appMetadataLabel}
          </label>
        )}
        <label style={{ display: 'block', fontSize: 12, color: '#bbb', marginBottom: 6 }}>
          <input
            type="checkbox"
            checked={includeBrowser}
            onChange={(e) => setIncludeBrowser(e.target.checked)}
            style={{ marginRight: 8 }}
          />
          Browser
        </label>
        <label style={{ display: 'block', fontSize: 12, color: '#bbb' }}>
          <input
            type="checkbox"
            checked={includeDevice}
            onChange={(e) => setIncludeDevice(e.target.checked)}
            style={{ marginRight: 8 }}
          />
          Device
        </label>
      </div>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 8,
          justifyContent: 'space-between',
          alignItems: 'center',
          marginTop: 8,
        }}
      >
        <span style={{ fontSize: 11, color: '#667' }}>{remaining} chars left</span>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button
            type="button"
            onClick={() => setShowPreview(!showPreview)}
            style={{
              background: '#1a1a30',
              border: '1px solid #2a2a50',
              color: '#8cf',
              borderRadius: 4,
              padding: '7px 10px',
              fontSize: 11,
              cursor: 'pointer',
              fontFamily: 'inherit',
            }}
          >
            Preview Data
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={submitting || !canSubmit}
            style={{
              background: submitting || !canSubmit ? '#111325' : '#142235',
              border: '1px solid #2a4a6a',
              color: submitting || !canSubmit ? '#556' : '#8cf',
              borderRadius: 4,
              padding: '7px 10px',
              fontSize: 11,
              cursor: submitting || !canSubmit ? 'default' : 'pointer',
              fontFamily: 'inherit',
            }}
          >
            {submitting ? 'Sending...' : 'Send report'}
          </button>
        </div>
      </div>

      {statusText && (
        <div style={{ marginTop: 10, fontSize: 11, color: '#8cf' }} role="status">
          {statusText}
        </div>
      )}

      {showPreview && isMobile && (
        <div
          style={{
            marginTop: 12,
            padding: 10,
            background: '#080810',
            border: '1px solid #2a2a50',
            borderRadius: 6,
            overflow: 'auto',
            maxHeight: 240,
          }}
        >
          <pre style={codeBlockStyle}>
            <code>{previewJson}</code>
          </pre>
        </div>
      )}
    </>
  );

  const modalWidth = showPreview && !isMobile ? 800 : 420;
  const innerStyle = {
    background: '#0c0c1e',
    border: '1px solid #2a2a50',
    borderRadius: 8,
    padding: 18,
    width: modalWidth,
    maxWidth: '95vw' as const,
    maxHeight: '85vh',
    overflowY: 'auto' as const,
    boxSizing: 'border-box' as const,
  };

  return (
    <div
      role="presentation"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.88)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 300,
      }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="snuggly-nudger-feedback-title"
        style={innerStyle}
        onClick={(e) => e.stopPropagation()}
      >
        {showPreview && !isMobile ? (
          <div style={{ display: 'flex', gap: 20, alignItems: 'flex-start' }}>
            <div style={{ flex: '0 0 380px', minWidth: 0 }}>{modalContent}</div>
            <div
              style={{
                flex: 1,
                minWidth: 0,
                padding: 10,
                background: '#080810',
                border: '1px solid #2a2a50',
                borderRadius: 6,
                overflow: 'auto',
                maxHeight: '70vh',
              }}
            >
              <pre style={codeBlockStyle}>
                <code>{previewJson}</code>
              </pre>
            </div>
          </div>
        ) : (
          modalContent
        )}
      </div>
    </div>
  );
}
