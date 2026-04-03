const VALID_TYPES = ['feedback', 'bug', 'other'] as const;
type ReportType = (typeof VALID_TYPES)[number];

interface ReportBody {
  type?: unknown;
  message?: unknown;
  version?: unknown;
  metadata?: unknown;
}

const DEFAULT_MAX_BODY_BYTES = 65_536;
const DEFAULT_UPSTREAM_TIMEOUT_MS = 15_000;

export interface ReportHandlerConfig {
  projectId: string;
  reportsApiUrl?: string;
  /** Max request body size in bytes (default 65536). */
  maxBodyBytes?: number;
  /** Upstream fetch timeout in ms (default 15000). */
  upstreamTimeoutMs?: number;
}

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function isAbortOrTimeout(err: unknown): boolean {
  if (err instanceof DOMException && (err.name === 'AbortError' || err.name === 'TimeoutError'))
    return true;
  return (
    typeof err === 'object' &&
    err !== null &&
    'name' in err &&
    (err as { name: string }).name === 'TimeoutError'
  );
}

async function readReportJsonBody(
  request: Request,
  maxBytes: number
): Promise<{ ok: true; body: ReportBody } | { ok: false; response: Response }> {
  const lenHeader = request.headers.get('content-length');
  if (lenHeader !== null && lenHeader !== '') {
    const n = Number(lenHeader);
    if (!Number.isFinite(n) || n < 0 || n > maxBytes) {
      return { ok: false, response: jsonResponse({ error: 'Request body too large' }, 413) };
    }
  }

  if (!request.body) {
    return { ok: false, response: jsonResponse({ error: 'Invalid JSON body' }, 400) };
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return { ok: false, response: jsonResponse({ error: 'Request body too large' }, 413) };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, response: jsonResponse({ error: 'Invalid JSON body' }, 400) };
  }

  if (total === 0) {
    return { ok: false, response: jsonResponse({ error: 'Invalid JSON body' }, 400) };
  }

  const buf = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    buf.set(c, offset);
    offset += c.byteLength;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(buf));
  } catch {
    return { ok: false, response: jsonResponse({ error: 'Invalid JSON body' }, 400) };
  }

  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, response: jsonResponse({ error: 'Invalid JSON body' }, 400) };
  }

  return { ok: true, body: parsed as ReportBody };
}

function asMetadata(value: unknown): Record<string, unknown> | undefined {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const obj = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  if (
    Object.prototype.hasOwnProperty.call(obj, 'app') &&
    obj.app !== null &&
    typeof obj.app === 'object' &&
    !Array.isArray(obj.app)
  ) {
    out.app = obj.app;
  }
  if (
    Object.prototype.hasOwnProperty.call(obj, 'browser') &&
    obj.browser !== null &&
    typeof obj.browser === 'object' &&
    !Array.isArray(obj.browser)
  ) {
    out.browser = obj.browser;
  }
  if (
    Object.prototype.hasOwnProperty.call(obj, 'device') &&
    obj.device !== null &&
    typeof obj.device === 'object' &&
    !Array.isArray(obj.device)
  ) {
    out.device = obj.device;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function sanitizeMessage(input: string): string {
  const withoutControl = Array.from(input)
    .filter((ch) => {
      const code = ch.codePointAt(0) ?? 0;
      return code >= 32 && code !== 127;
    })
    .join('');

  return withoutControl
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .replace(/@/g, '@\u200b')
    .trim()
    .slice(0, 1000);
}

function asReportType(value: unknown): ReportType | null {
  if (typeof value !== 'string') return null;
  return VALID_TYPES.includes(value as ReportType) ? (value as ReportType) : null;
}

function asSafeVersion(value: unknown): string {
  if (typeof value !== 'string') return 'unknown';
  return value.replace(/[^0-9A-Za-z.\-_]/g, '').slice(0, 40) || 'unknown';
}

export function createReportHandler(config: ReportHandlerConfig) {
  const maxBodyBytes = config.maxBodyBytes ?? DEFAULT_MAX_BODY_BYTES;
  const upstreamTimeoutMs = config.upstreamTimeoutMs ?? DEFAULT_UPSTREAM_TIMEOUT_MS;

  return {
    async POST(request: Request): Promise<Response> {
      const reportsApiUrl = config.reportsApiUrl ?? process.env.REPORTS_API_URL;
      if (!reportsApiUrl) {
        return new Response(JSON.stringify({ error: 'Reports API not configured' }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      const read = await readReportJsonBody(request, maxBodyBytes);
      if (!read.ok) return read.response;
      const body = read.body;

      const type = asReportType(body.type);
      if (!type) {
        return new Response(JSON.stringify({ error: 'Invalid report type' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (typeof body.message !== 'string') {
        return new Response(JSON.stringify({ error: 'Message is required' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      const message = sanitizeMessage(body.message);
      if (!message) {
        return new Response(JSON.stringify({ error: 'Message is empty after sanitization' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      const version = asSafeVersion(body.version);
      const metadata = asMetadata(body.metadata);

      const payload: Record<string, unknown> = {
        projectId: config.projectId,
        description: message,
        version,
        category: type,
      };
      if (metadata !== undefined) payload.metadata = metadata;

      const url = `${reportsApiUrl.trim().replace(/\/$/, '')}/api/reports`;
      let reportsResponse: Response;
      try {
        reportsResponse = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(upstreamTimeoutMs),
        });
      } catch (err) {
        if (isAbortOrTimeout(err)) {
          return new Response(JSON.stringify({ error: 'Upstream request timed out' }), {
            status: 502,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return new Response(JSON.stringify({ error: 'Upstream request failed' }), {
          status: 502,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (!reportsResponse.ok) {
        return new Response(JSON.stringify({ error: 'Failed to send report' }), {
          status: 502,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      return new Response(JSON.stringify({ ok: true }), {
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store, max-age=0',
        },
      });
    },
  };
}
