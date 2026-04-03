export async function POST(request: Request): Promise<Response> {
  let data: unknown;
  try {
    data = await request.json();
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  // Demo-only visibility for proxied payloads.
  console.log('[demo][reports] received payload', data);
  return Response.json({ ok: true, received: true });
}
