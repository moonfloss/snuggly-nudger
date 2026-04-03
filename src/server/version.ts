export interface VersionHandlerConfig {
  version: string;
}

const headers = {
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store, max-age=0',
} as const;

export function createVersionHandler(config: VersionHandlerConfig) {
  return {
    GET() {
      const version = config.version?.trim() || '0.0.0';
      return new Response(JSON.stringify({ version }), { headers });
    },
  };
}
