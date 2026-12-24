const SITE_NAME = 'KOMYA - Le réseau des entrepreneurs qui avancent.';
const DEFAULT_DESCRIPTION = 'Connecter · Partager · Développer';
const DEFAULT_IMAGE = 'https://komya.netlify.app/icon-512.png';

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}

function setMeta(html, attribute, key, value) {
  const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`<meta\\s+${attribute}="${escapedKey}"\\s+content="[^"]*"\\s*\\/?>(?:\\s*)`, 'i');
  const tag = `<meta ${attribute}="${key}" content="${escapeHtml(value)}" />`;
  return pattern.test(html) ? html.replace(pattern, tag) : html.replace('</head>', `  ${tag}\\n  </head>`);
}

async function loadPublishedResource(id) {
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) return null;

  const endpoint = new URL('/rest/v1/resources', supabaseUrl);
  endpoint.searchParams.set('select', 'id,title,summary,expires_at');
  endpoint.searchParams.set('id', `eq.${id}`);
  endpoint.searchParams.set('published', 'eq.true');
  endpoint.searchParams.set('suspended_at', 'is.null');
  endpoint.searchParams.set('limit', '1');

  const response = await fetch(endpoint, {
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      Accept: 'application/json',
    },
  });
  if (!response.ok) throw new Error(`Supabase metadata request failed: ${response.status}`);
  const rows = await response.json();
  const resource = Array.isArray(rows) ? rows[0] : null;
  if (!resource) return null;
  if (resource.expires_at && new Date(resource.expires_at).getTime() <= Date.now()) return null;
  return resource;
}

export default async (request) => {
  const url = new URL(request.url);
  const id = url.searchParams.get('id') || '';
  const validId = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);

  let htmlResponse;
  try {
    htmlResponse = await fetch(new URL('/index.html', url.origin), {
      headers: { Accept: 'text/html' },
    });
    if (!htmlResponse.ok) throw new Error('Application HTML unavailable');
  } catch {
    return new Response('KOMYA est temporairement indisponible.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }

  let html = await htmlResponse.text();
  let resource = null;
  if (validId) {
    try { resource = await loadPublishedResource(id); }
    catch (error) { console.error('Resource preview metadata error:', error); }
  }

  const title = resource?.title
    ? `${resource.title} | KOMYA`
    : SITE_NAME;
  const description = resource?.summary?.trim()
    ? resource.summary.trim().slice(0, 220)
    : DEFAULT_DESCRIPTION;
  const canonicalUrl = resource
    ? `${url.origin}/resource/${encodeURIComponent(id)}`
    : url.origin + '/';

  html = html.replace(/<title>[\\s\\S]*?<\\/title>/i, `<title>${escapeHtml(title)}</title>`);
  html = setMeta(html, 'name', 'description', description);
  html = setMeta(html, 'property', 'og:title', title);
  html = setMeta(html, 'property', 'og:description', description);
  html = setMeta(html, 'property', 'og:image', DEFAULT_IMAGE);
  html = setMeta(html, 'property', 'og:url', canonicalUrl);
  html = setMeta(html, 'property', 'og:type', 'website');
  html = setMeta(html, 'name', 'twitter:card', 'summary_large_image');
  html = setMeta(html, 'name', 'twitter:title', title);
  html = setMeta(html, 'name', 'twitter:description', description);
  html = setMeta(html, 'name', 'twitter:image', DEFAULT_IMAGE);
  html = html.replace('</head>', `  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />\\n  </head>`);

  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': resource ? 'public, max-age=300, s-maxage=300' : 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    },
  });
};
