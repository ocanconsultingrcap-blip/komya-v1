const SITE_NAME = 'KOMYA - Le réseau des entrepreneurs qui avancent.';
const DEFAULT_DESCRIPTION = 'Connecter · Partager · Développer';
const DEFAULT_IMAGE = 'https://komya.netlify.app/icons/icon-512.png';

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}

function setMeta(html, attribute, key, value) {
  const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`<meta\\s+${attribute}="${escapedKey}"\\s+content="[^"]*"\\s*\/?>(?:\\s*)`, 'i');
  const tag = `<meta ${attribute}="${key}" content="${escapeHtml(value)}" />`;
  return pattern.test(html) ? html.replace(pattern, tag) : html.replace('</head>', `  ${tag}\n  </head>`);
}

function env(name) {
  try { return Netlify.env.get(name) || process.env[name] || ''; }
  catch { return process.env[name] || ''; }
}

function publicPostImageUrl(path) {
  const supabaseUrl = env('SUPABASE_URL') || env('VITE_SUPABASE_URL');
  if (!path || !supabaseUrl) return null;
  const encodedPath = path.split('/').map(encodeURIComponent).join('/');
  return new URL(`/storage/v1/object/public/post-media/${encodedPath}`, supabaseUrl).toString();
}

async function signedPostImageUrl(path) {
  const supabaseUrl = env('SUPABASE_URL') || env('VITE_SUPABASE_URL');
  const serviceRoleKey = env('SUPABASE_SERVICE_ROLE_KEY');
  // Tant que post-media est encore public, utiliser son URL publique. Après
  // migration 0029, la clé serveur permet de produire une URL signée.
  if (!serviceRoleKey) return publicPostImageUrl(path);
  if (!path || !supabaseUrl) return null;

  const encodedPath = path.split('/').map(encodeURIComponent).join('/');
  const endpoint = new URL(`/storage/v1/object/sign/post-media/${encodedPath}`, supabaseUrl);
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ expiresIn: 7 * 24 * 60 * 60 }),
  });
  if (!response.ok) throw new Error(`Unable to sign public post preview image: ${response.status}`);
  const result = await response.json();
  const signedPath = result.signedURL || result.signedUrl;
  return signedPath ? new URL(signedPath, supabaseUrl).toString() : publicPostImageUrl(path);
}

async function fetchRow(table, id, select, filters, key, url) {
  if (!url || !key) return null;
  const endpoint = new URL(`/rest/v1/${table}`, url);
  endpoint.searchParams.set('select', select);
  endpoint.searchParams.set('id', `eq.${id}`);
  endpoint.searchParams.set('limit', '1');
  for (const [name, value] of Object.entries(filters)) endpoint.searchParams.set(name, value);
  const response = await fetch(endpoint, {
    headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: 'application/json' },
  });
  if (!response.ok) throw new Error(`Supabase ${table} metadata request failed: ${response.status}`);
  const rows = await response.json();
  return Array.isArray(rows) ? rows[0] || null : null;
}

async function loadPublishedResource(id) {
  const url = env('SUPABASE_URL') || env('VITE_SUPABASE_URL');
  const anonKey = env('VITE_SUPABASE_ANON_KEY') || env('SUPABASE_ANON_KEY');
  if (!url || !anonKey) return null;
  const response = await fetch(new URL('/rest/v1/rpc/komya_public_resource_preview', url), {
    method: 'POST',
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ p_resource_id: id }),
  });
  if (!response.ok) throw new Error(`Supabase resource preview request failed: ${response.status}`);
  const rows = await response.json();
  return Array.isArray(rows) ? rows[0] || null : null;
}

async function loadPublicPost(id, networkPost = false) {
  const url = env('SUPABASE_URL') || env('VITE_SUPABASE_URL');
  const anonKey = env('VITE_SUPABASE_ANON_KEY') || env('SUPABASE_ANON_KEY');
  if (!url || !anonKey) return null;
  const response = await fetch(new URL('/rest/v1/rpc/komya_public_post_preview', url), {
    method: 'POST',
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ p_post_id: id, p_network_post: networkPost }),
  });
  if (!response.ok) throw new Error(`Supabase post preview request failed: ${response.status}`);
  const rows = await response.json();
  return Array.isArray(rows) ? rows[0] || null : null;
}

export default async (request) => {
  const url = new URL(request.url);
  const id = url.searchParams.get('id') || '';
  const kind = url.searchParams.get('kind') || 'resource';
  const validId = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);

  let htmlResponse;
  try {
    htmlResponse = await fetch(new URL('/index.html', url.origin), { headers: { Accept: 'text/html' } });
    if (!htmlResponse.ok) throw new Error('Application HTML unavailable');
  } catch {
    return new Response('KOMYA est temporairement indisponible.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }

  let html = await htmlResponse.text();
  let item = null;
  const isPost = kind === 'post' || kind === 'network-post';
  const isNetworkPost = kind === 'network-post';
  if (validId) {
    try {
      item = isPost ? await loadPublicPost(id, isNetworkPost) : await loadPublishedResource(id);
    } catch (error) { console.error('Share preview metadata error:', error); }
  }
  const title = isPost
    ? (item ? (item.category === 'Interview' ? `Interview de ${item.author_name || 'membre KOMYA'}` : `${item.category || 'Publication'} | KOMYA`) : SITE_NAME)
    : (item?.title ? `${item.title} | KOMYA` : SITE_NAME);
  const description = isPost
    ? (item?.body?.trim() ? item.body.trim().replace(/\s+/g, ' ').slice(0, 220) : DEFAULT_DESCRIPTION)
    : (item?.summary?.trim() ? item.summary.trim().slice(0, 220) : DEFAULT_DESCRIPTION);
  let imageUrl = DEFAULT_IMAGE;
  if (isPost && item?.image_path) {
    try { imageUrl = await signedPostImageUrl(item.image_path) || DEFAULT_IMAGE; }
    catch (error) { console.error('Public post image signing failed:', error); }
  }
  const canonicalUrl = validId
    ? `${url.origin}/${(kind === 'network-post' ? 'network-post' : isPost ? 'post' : 'resource')}/${encodeURIComponent(id)}`
    : url.origin + '/';

  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`);
  html = setMeta(html, 'name', 'description', description);
  html = setMeta(html, 'property', 'og:title', title);
  html = setMeta(html, 'property', 'og:description', description);
  html = setMeta(html, 'property', 'og:image', imageUrl);
  html = setMeta(html, 'property', 'og:url', canonicalUrl);
  html = setMeta(html, 'property', 'og:type', 'article');
  html = setMeta(html, 'name', 'twitter:card', 'summary_large_image');
  html = setMeta(html, 'name', 'twitter:title', title);
  html = setMeta(html, 'name', 'twitter:description', description);
  html = setMeta(html, 'name', 'twitter:image', imageUrl);
  html = html.replace('</head>', `  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />\n  </head>`);

  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': item ? 'public, max-age=300, s-maxage=300' : 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    },
  });
};
