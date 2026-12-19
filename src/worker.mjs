const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    if (pathname !== '/api/releases') return new Response(null, { status: 404, headers });

    const { method } = request;
    if (method !== 'GET' && method !== 'HEAD') {
      return new Response(null, { status: 405, headers: { ...headers, Allow: 'GET, HEAD' } });
    }

    try {
      const params = new URL(request.url).searchParams;
      const major = params.get('major') ?? '15';
      const arch = params.get('arch') ?? 'amd64';
      if (!['15', '16'].includes(major) || !['amd64', 'aarch64'].includes(arch) ||
          params.getAll('arch').length > 1 || params.getAll('major').length > 1) {
        return new Response(null, { status: 400, headers });
      }
      const key = arch === 'aarch64' ? `releases-${major}-aarch64.json` :
        (major === '16' ? 'releases-16.json' : 'releases.json');
      const manifest = await env.PACKAGES.get(key);
      const body = manifest ? manifest.body : '{"release":null}';
      return new Response(method === 'HEAD' ? null : body, {
        headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' },
      });
    } catch {
      return new Response(null, { status: 503, headers });
    }
  },
};
