function env(name) {
  try { return Netlify.env.get(name) || ''; } catch { return ''; }
}

function escapeXml(value) {
  return String(value).replace(/[<>&"']/g, char => ({
    '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;',
  })[char]);
}

export default async () => {
  const baseUrl = env('SUPABASE_URL') || env('VITE_SUPABASE_URL');
  const anonKey = env('VITE_SUPABASE_ANON_KEY') || env('SUPABASE_ANON_KEY');
  if (!baseUrl || !anonKey) {
    return new Response('Sitemap temporarily unavailable', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }

  try {
    const response = await fetch(new URL('/rest/v1/rpc/komya_public_sitemap', baseUrl), {
      method: 'POST',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: '{}',
    });
    if (!response.ok) throw new Error(`Sitemap RPC failed: ${response.status}`);
    const rows = await response.json();
    const origin = 'https://komya.netlify.app';
    const urls = (Array.isArray(rows) ? rows : []).map(row => {
      const loc = new URL(row.path, origin).toString();
      const lastmod = row.lastmod ? new Date(row.lastmod).toISOString() : null;
      return `<url><loc>${escapeXml(loc)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}</url>`;
    }).join('');
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`;
    return new Response(xml, {
      status: 200,
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=900, s-maxage=900',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    console.error('KOMYA sitemap generation failed:', error instanceof Error ? error.message : 'unknown error');
    return new Response('Sitemap temporarily unavailable', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }
};
