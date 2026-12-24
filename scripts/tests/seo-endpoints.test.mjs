import test from 'node:test';
import assert from 'node:assert/strict';
import sitemap from '../../netlify/functions/sitemap.mjs';
import robots from '../../netlify/functions/robots.mjs';

test('sitemap uses the incoming production host and only the publishable API key', async () => {
  const previousNetlify = globalThis.Netlify;
  const previousFetch = globalThis.fetch;
  globalThis.Netlify = {
    env: {
      get(name) {
        if (name === 'VITE_SUPABASE_URL') return 'https://komya-test.supabase.co';
        if (name === 'VITE_SUPABASE_ANON_KEY') return 'sb_publishable_test';
        return '';
      },
    },
  };
  globalThis.fetch = async (input, init = {}) => {
    assert.equal(new URL(input).pathname, '/rest/v1/rpc/komya_public_sitemap');
    assert.equal(init.headers.apikey, 'sb_publishable_test');
    assert.equal('Authorization' in init.headers, false);
    return Response.json([
      { path: '/', lastmod: '2026-12-24T10:00:00.000Z' },
      { path: '/resource/abc', lastmod: null },
    ]);
  };

  try {
    const response = await sitemap(new Request('https://komya.example/sitemap.xml'));
    const xml = await response.text();
    assert.equal(response.status, 200);
    assert.ok(xml.includes('<loc>https://komya.example/</loc>'));
    assert.ok(xml.includes('<loc>https://komya.example/resource/abc</loc>'));
    assert.doesNotMatch(xml, /komya\.netlify\.app/);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousNetlify === undefined) delete globalThis.Netlify;
    else globalThis.Netlify = previousNetlify;
  }
});

test('robots.txt publishes a sitemap URL on the incoming host', async () => {
  const response = await robots(new Request('https://komya.example/robots.txt'));
  const body = await response.text();
  assert.equal(response.status, 200);
  assert.match(body, /Sitemap: https:\/\/komya\.example\/sitemap\.xml/);
  assert.match(body, /Disallow: \/notifications/);
});
