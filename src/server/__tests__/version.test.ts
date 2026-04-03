// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createVersionHandler } from '../version';

describe('createVersionHandler', () => {
  it('returns trimmed version value', async () => {
    const { GET } = createVersionHandler({ version: ' 1.2.3 ' });
    const response = GET();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ version: '1.2.3' });
    expect(response.headers.get('content-type')).toContain('application/json');
  });

  it('falls back to 0.0.0 for empty version', async () => {
    const { GET } = createVersionHandler({ version: '   ' });
    const response = GET();

    await expect(response.json()).resolves.toEqual({ version: '0.0.0' });
  });
});
