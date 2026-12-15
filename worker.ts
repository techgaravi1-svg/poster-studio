interface Env {
  ASSETS?: {
    fetch: (request: Request | string) => Promise<Response>;
  };
  VERCEL_API_URL?: string;
}

// Cloudflare Workers runtime global (streaming HTML editor)
declare const HTMLRewriter: any;

interface PageMeta {
  title: string;
  description: string;
  keywords: string;
  canonical: string;
  image: string;
  type: string;
  robots: string;
  jsonLd: object[];
}

const backendBaseOf = (env: Env) => env.VERCEL_API_URL?.replace(/\/$/, '') || 'https://dungeons-api.vercel.app';

async function proxyToApi(request: Request, env: Env, pathAndQuery: string): Promise<Response> {
  const backendBase = backendBaseOf(env);
  const targetUrl = new URL(pathAndQuery, backendBase);

  const headers = new Headers(request.headers);
  headers.set('host', new URL(backendBase).host);

  const proxyRequest = new Request(targetUrl.toString(), {
    method: request.method,
    headers,
    body: ['GET', 'HEAD'].includes(request.method) ? undefined : request.body,
    redirect: 'follow',
  });

  try {
    return await fetch(proxyRequest);
  } catch (err: any) {
    return new Response(
      JSON.stringify({
        success: false,
        error: 'Proxy Error: Could not reach backend server',
        details: err?.message || String(err),
      }),
      {
        status: 502,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}

const escapeAttr = (v: string) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

/** Page title / description / social preview / structured data for this URL (cached at the edge for 10 minutes). */
async function loadPageMeta(env: Env, pathAndQuery: string): Promise<PageMeta | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1500);
  try {
    const metaUrl = `${backendBaseOf(env)}/api/seo/page?path=${encodeURIComponent(pathAndQuery)}`;
    const res = await fetch(metaUrl, { signal: controller.signal, cf: { cacheTtl: 600, cacheEverything: true } } as any);
    if (!res.ok) return null;
    const data: any = await res.json();
    const meta = data?.meta;
    return meta && typeof meta.title === 'string' ? (meta as PageMeta) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Puts the page's own SEO tags into the HTML. Any problem: the page is sent unchanged. */
async function withPageSeo(response: Response, env: Env, pathAndQuery: string): Promise<Response> {
  const type = response.headers.get('content-type') || '';
  if (!type.includes('text/html') || typeof HTMLRewriter === 'undefined') return response;
  const meta = await loadPageMeta(env, pathAndQuery);
  if (!meta) return response;

  const setContent = (value: string) => ({ element: (el: any) => el.setAttribute('content', value) });
  const jsonLd = (meta.jsonLd || [])
    .map((obj) => `<script type="application/ld+json" data-seo="page">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`)
    .join('');

  try {
    return new HTMLRewriter()
      .on('title', { element: (el: any) => el.setInnerContent(meta.title) })
      .on('meta[name="description"]', setContent(meta.description))
      .on('meta[name="keywords"]', setContent(meta.keywords))
      .on('meta[name="robots"]', setContent(meta.robots))
      .on('meta[property="og:title"]', setContent(meta.title))
      .on('meta[property="og:description"]', setContent(meta.description))
      .on('meta[property="og:image"]', setContent(meta.image))
      .on('meta[property="og:type"]', setContent(meta.type === 'product' ? 'product' : 'website'))
      .on('meta[name="twitter:title"]', setContent(meta.title))
      .on('meta[name="twitter:description"]', setContent(meta.description))
      .on('meta[name="twitter:image"]', setContent(meta.image))
      .on('head', {
        element: (el: any) =>
          el.append(
            `<link rel="canonical" href="${escapeAttr(meta.canonical)}" data-seo="page" /><meta property="og:url" content="${escapeAttr(meta.canonical)}" data-seo="page" />${jsonLd}`,
            { html: true },
          ),
      })
      .transform(response);
  } catch {
    return response;
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // Proxy /api/* requests to Vercel Serverless Express API
    if (url.pathname.startsWith('/api/')) {
      return proxyToApi(request, env, url.pathname + url.search);
    }

    // SEO files generated from the live catalogue
    if (url.pathname === '/sitemap.xml') return proxyToApi(request, env, '/api/sitemap.xml');
    if (url.pathname === '/merchant-feed.xml') return proxyToApi(request, env, '/api/merchant-feed.xml');

    // Serve static assets with single-page-application routing via Cloudflare Assets
    if (env.ASSETS && typeof env.ASSETS.fetch === 'function') {
      const response = await env.ASSETS.fetch(request);
      // Page URLs (no file extension) get their own title, description and structured data
      const lastSegment = url.pathname.split('/').pop() || '';
      if (request.method === 'GET' && !lastSegment.includes('.')) {
        return withPageSeo(response, env, url.pathname + url.search);
      }
      return response;
    }

    return fetch(request);
  },
};
