// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createReportHandler } from '../report';

describe('createReportHandler', () => {
  const originalEnv = process.env.REPORTS_API_URL;

  beforeEach(() => {
    process.env.REPORTS_API_URL = originalEnv;
    vi.restoreAllMocks();
  });

  afterEach(() => {
    process.env.REPORTS_API_URL = originalEnv;
  });

  it('returns 500 when reports api URL is not configured', async () => {
    delete process.env.REPORTS_API_URL;
    const { POST } = createReportHandler({ projectId: 'demo' });
    const req = new Request('http://localhost/api/report', {
      method: 'POST',
      body: JSON.stringify({ type: 'bug', message: 'x' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: 'Reports API not configured' });
  });

  it('returns 400 for invalid JSON body', async () => {
    const { POST } = createReportHandler({
      projectId: 'demo',
      reportsApiUrl: 'https://reports.example.com',
    });
    const req = new Request('http://localhost/api/report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{bad json',
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual({ error: 'Invalid JSON body' });
  });

  it('returns 400 for invalid report type', async () => {
    const { POST } = createReportHandler({
      projectId: 'demo',
      reportsApiUrl: 'https://reports.example.com',
    });
    const req = new Request('http://localhost/api/report', {
      method: 'POST',
      body: JSON.stringify({ type: 'invalid', message: 'broken' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual({ error: 'Invalid report type' });
  });

  it('returns 400 when message is missing', async () => {
    const { POST } = createReportHandler({
      projectId: 'demo',
      reportsApiUrl: 'https://reports.example.com',
    });
    const req = new Request('http://localhost/api/report', {
      method: 'POST',
      body: JSON.stringify({ type: 'bug' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual({ error: 'Message is required' });
  });

  it('returns 400 when message is empty after sanitization', async () => {
    const { POST } = createReportHandler({
      projectId: 'demo',
      reportsApiUrl: 'https://reports.example.com',
    });
    const req = new Request('http://localhost/api/report', {
      method: 'POST',
      body: JSON.stringify({ type: 'bug', message: '\u0001\u0002\t ' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual({ error: 'Message is empty after sanitization' });
  });

  it('sanitizes and proxies payload for valid request', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const { POST } = createReportHandler({
      projectId: 'demo',
      reportsApiUrl: 'https://reports.example.com/',
    });
    const req = new Request('http://localhost/api/report', {
      method: 'POST',
      body: JSON.stringify({
        type: 'bug',
        message: '\u0001 <b>Hello</b>\nworld @dev ',
        version: ' 1.2.3+meta/unsafe ',
        metadata: {
          app: { route: '/settings' },
          browser: { ua: 'x' },
          device: { width: 1200 },
          ignored: { shouldDrop: true },
          list: ['nope'],
        },
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://reports.example.com/api/reports',
      expect.objectContaining({ method: 'POST', signal: expect.any(AbortSignal) })
    );

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const sent = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(sent).toEqual({
      projectId: 'demo',
      description: 'Helloworld @\u200bdev',
      version: '1.2.3metaunsafe',
      category: 'bug',
      metadata: {
        app: { route: '/settings' },
        browser: { ua: 'x' },
        device: { width: 1200 },
      },
    });
  });

  it('returns 502 when upstream returns non-ok response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('nope', { status: 500 })));
    const { POST } = createReportHandler({
      projectId: 'demo',
      reportsApiUrl: 'https://reports.example.com',
    });
    const req = new Request('http://localhost/api/report', {
      method: 'POST',
      body: JSON.stringify({ type: 'feedback', message: 'test' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(502);
    await expect(res.json()).resolves.toEqual({ error: 'Failed to send report' });
  });

  it('returns 413 when Content-Length exceeds limit', async () => {
    const { POST } = createReportHandler({
      projectId: 'demo',
      reportsApiUrl: 'https://reports.example.com',
    });
    const req = new Request('http://localhost/api/report', {
      method: 'POST',
      headers: { 'Content-Length': '100000' },
      body: JSON.stringify({ type: 'bug', message: 'x' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(413);
    await expect(res.json()).resolves.toEqual({ error: 'Request body too large' });
  });

  it('returns 413 when body stream exceeds limit', async () => {
    const { POST } = createReportHandler({
      projectId: 'demo',
      reportsApiUrl: 'https://reports.example.com',
      maxBodyBytes: 100,
    });
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode('{"type":"bug","message":"'));
        controller.enqueue(encoder.encode('y'.repeat(200)));
        controller.enqueue(encoder.encode('"}'));
        controller.close();
      },
    });
    const req = new Request('http://localhost/api/report', {
      method: 'POST',
      body: stream,
      duplex: 'half',
    });

    const res = await POST(req);
    expect(res.status).toBe(413);
    await expect(res.json()).resolves.toEqual({ error: 'Request body too large' });
  });

  it('returns 502 when upstream fetch throws', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));
    const { POST } = createReportHandler({
      projectId: 'demo',
      reportsApiUrl: 'https://reports.example.com',
    });
    const req = new Request('http://localhost/api/report', {
      method: 'POST',
      body: JSON.stringify({ type: 'feedback', message: 'test' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(502);
    await expect(res.json()).resolves.toEqual({ error: 'Upstream request failed' });
  });
});
