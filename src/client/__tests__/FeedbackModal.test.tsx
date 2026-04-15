import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FEEDBACK_REPORT_SUCCESS_MESSAGE } from '../useFeedbackReport';
import { FeedbackModal } from '../FeedbackModal';

describe('FeedbackModal', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders core fields and disables send while message is empty', () => {
    render(<FeedbackModal version="1.0.0" onClose={vi.fn()} />);

    expect(screen.getByLabelText('Feedback')).toBeInTheDocument();
    expect(screen.getByLabelText('Bug report')).toBeInTheDocument();
    expect(screen.getByLabelText('Other (explain)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send report' })).toBeDisabled();
  });

  it('submits payload and closes after success', async () => {
    const onClose = vi.fn();
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    render(
      <FeedbackModal
        version="1.0.0"
        appMetadata={{ route: '/settings' }}
        appMetadataLabel="App Context"
        onClose={onClose}
      />
    );

    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Button is misaligned' } });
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
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });
});
