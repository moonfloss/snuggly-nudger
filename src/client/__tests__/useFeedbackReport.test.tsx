import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FEEDBACK_REPORT_SUCCESS_MESSAGE, useFeedbackReport } from '../useFeedbackReport';

function Harness({
  version,
  appMetadata,
  reportEndpoint,
  onSubmitSuccess,
}: {
  version: string;
  appMetadata?: Record<string, unknown> | null;
  reportEndpoint?: string;
  onSubmitSuccess?: () => void;
}) {
  const fr = useFeedbackReport({ version, appMetadata, reportEndpoint, onSubmitSuccess });

  return (
    <div>
      <input
        type="radio"
        name="t"
        aria-label="Feedback"
        checked={fr.type === 'feedback'}
        onChange={() => fr.setType('feedback')}
      />
      <textarea
        aria-label="Message"
        value={fr.message}
        onChange={(e) => fr.setMessage(e.target.value)}
      />
      <button
        type="button"
        disabled={fr.submitting || !fr.canSubmit}
        onClick={() => void fr.submit()}
      >
        Send report
      </button>
      <button type="button" onClick={fr.togglePreview}>
        Preview Data
      </button>
      {fr.statusText && <span role="status">{fr.statusText}</span>}
      {fr.showPreview && <pre data-testid="preview">{fr.previewJson}</pre>}
    </div>
  );
}

describe('useFeedbackReport', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('disables send while message is empty', () => {
    render(<Harness version="1.0.0" />);
    expect(screen.getByRole('button', { name: 'Send report' })).toBeDisabled();
  });

  it('submits payload and invokes onSubmitSuccess', async () => {
    const onSubmitSuccess = vi.fn();
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    render(
      <Harness
        version="1.0.0"
        appMetadata={{ route: '/settings' }}
        onSubmitSuccess={onSubmitSuccess}
      />
    );

    fireEvent.change(screen.getByRole('textbox', { name: 'Message' }), {
      target: { value: 'Button is misaligned' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send report' }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(body).toMatchObject({
      type: 'bug',
      message: 'Button is misaligned',
      version: '1.0.0',
      metadata: { app: { route: '/settings' } },
    });

    expect(screen.getByText(FEEDBACK_REPORT_SUCCESS_MESSAGE)).toBeInTheDocument();
    await waitFor(() => {
      expect(onSubmitSuccess).toHaveBeenCalledTimes(1);
    });
  });

  it('shows error message when request fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network')));
    render(<Harness version="1.0.0" />);

    fireEvent.change(screen.getByRole('textbox', { name: 'Message' }), {
      target: { value: 'Unable to save profile.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send report' }));

    await waitFor(() => {
      expect(screen.getByText('Could not send report. Please try again.')).toBeInTheDocument();
    });
  });

  it('toggles preview panel', () => {
    render(<Harness version="1.0.0" />);
    expect(screen.queryByTestId('preview')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Preview Data' }));
    expect(screen.getByTestId('preview')).toHaveTextContent('(empty)');
  });
});
