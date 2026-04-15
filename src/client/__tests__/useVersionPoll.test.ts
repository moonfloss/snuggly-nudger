import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useVersionPoll } from '../useVersionPoll';

describe('useVersionPoll', () => {
  beforeEach(() => {
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'visible',
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps updateAvailable null when versions match', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ version: '1.0.0' }), { status: 200 }))
    );

    const { result } = renderHook(() => useVersionPoll('1.0.0', { pollIntervalMs: 10_000 }));
    await waitFor(() => {
      expect(result.current.updateAvailable).toBeNull();
    });
  });

  it('sets updateAvailable when deployed version differs', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ version: '2.0.0' }), { status: 200 }))
    );

    const { result } = renderHook(() => useVersionPoll('1.0.0', { pollIntervalMs: 10_000 }));
    await waitFor(() => {
      expect(result.current.updateAvailable).toBe('2.0.0');
    });
  });

  it('dismisses and remembers dismissed version', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ version: '2.0.0' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const { result } = renderHook(() => useVersionPoll('1.0.0', { pollIntervalMs: 10_000 }));
    await waitFor(() => {
      expect(result.current.updateAvailable).toBe('2.0.0');
    });

    act(() => {
      result.current.dismissUpdate();
    });
    expect(result.current.updateAvailable).toBeNull();

    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(result.current.updateAvailable).toBeNull();
    });
  });

  it('invokes onUpdateAvailable once per deployed version across polls', async () => {
    const onUpdateAvailable = vi.fn();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ version: '2.0.0' }), { status: 200 }))
    );

    renderHook(() => useVersionPoll('1.0.0', { pollIntervalMs: 25, onUpdateAvailable }));

    await waitFor(() => {
      expect(onUpdateAvailable).toHaveBeenCalledTimes(1);
    });
    expect(onUpdateAvailable).toHaveBeenCalledWith('2.0.0');

    await waitFor(
      () => {
        expect(vi.mocked(fetch).mock.calls.length).toBeGreaterThanOrEqual(3);
      },
      { timeout: 4000 }
    );
    expect(onUpdateAvailable).toHaveBeenCalledTimes(1);
  });

  it('shows system notification when document is hidden and permission is granted', async () => {
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'hidden',
    });

    const NotificationMock = vi.fn();
    Object.assign(NotificationMock, { permission: 'granted' as NotificationPermission });
    vi.stubGlobal('Notification', NotificationMock);

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ version: '2.0.0' }), { status: 200 }))
    );

    renderHook(() => useVersionPoll('1.0.0', { pollIntervalMs: 10_000, systemNotification: true }));

    await waitFor(() => {
      expect(NotificationMock).toHaveBeenCalledTimes(1);
    });
    expect(NotificationMock).toHaveBeenCalledWith(
      'Update available',
      expect.objectContaining({ body: expect.stringContaining('2.0.0') })
    );
  });

  it('checks on visibility change', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ version: '1.0.0' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    renderHook(() => useVersionPoll('1.0.0', { pollIntervalMs: 30_000 }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
  });
});
