import test from 'node:test';
import assert from 'node:assert/strict';
import preview from '../../netlify/functions/resource-preview.mjs';

const UUID = '123e4567-e89b-42d3-a456-426614174000';
const DEFAULT_IMAGE = 'https://komya.example/icons/icon-512.png';
const BASE_HTML = `<!doctype html><html><head>
<title>KOMYA</title>
<meta name="description" content="Connecter">
<meta property="og:title" content="KOMYA">
<meta property="og:description" content="Connecter">
<meta property="og:image" content="${DEFAULT_IMAGE}">
<meta property="og:url" content="https://komya.example/">
<meta property="og:type" content="website">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="KOMYA">
<meta name="twitter:description" content="Connecter">
<meta name="twitter:image" content="${DEFAULT_IMAGE}">
</head><body><div id="root"></div></body></html>`;

async function runPreview(path, rpcResult, envOverrides = {}) {
  const originalFetch = globalThis.fetch;
  const envKeys = ['SUPABASE_URL', 'VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY', 'SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY'];
  const savedEnv = Object.fromEntries(envKeys.map(key => [key, process.env[key]]));
  process.env.SUPABASE_URL = 'https://komya-test.supabase.co';
  process.env.VITE_SUPABASE_ANON_KEY = 'anon-test-key';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'server-only-test-key';
  for (const [key, value] of Object.entries(envOverrides)) {
    if (value === null) delete process.env[key];
    else process.env[key] = value;
  }

  const calls = { signedImages: 0 };
  globalThis.fetch = async (input, init = {}) => {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const url = new URL(raw);
    if (url.pathname === '/index.html') {
      return new Response(BASE_HTML, { status: 200, headers: { 'Content-Type': 'text/html' } });
    }
    if (url.pathname === '/rest/v1/rpc/komya_public_post_preview') {
      assert.equal(init.headers.apikey, 'anon-test-key');
      assert.equal('Authorization' in init.headers, false);
      return Response.json(rpcResult('post', JSON.parse(init.body || '{}')));
    }
    if (url.pathname === '/rest/v1/rpc/komya_public_resource_preview') {
      assert.equal(init.headers.apikey, 'anon-test-key');
      assert.equal('Authorization' in init.headers, false);
      return Response.json(rpcResult('resource', JSON.parse(init.body || '{}')));
    }
    if (url.pathname.includes('/storage/v1/object/sign/post-media/')) {
      calls.signedImages += 1;
      assert.equal(init.method, 'POST');
      assert.equal(init.headers.apikey, 'server-only-test-key');
      assert.equal('Authorization' in init.headers, false);
      assert.equal(JSON.parse(init.body).expiresIn, 7 * 24 * 60 * 60);
      return Response.json({ signedURL: '/storage/v1/object/sign/post-media/private/image.jpg?token=preview-image-token' });
    }
    throw new Error('Unexpected fetch in share preview test: ' + url);
  };

  try {
    const response = await preview(new Request('https://komya.example' + path));
    return { response, calls };
  } finally {
    globalThis.fetch = originalFetch;
    for (const [key, value] of Object.entries(savedEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

test('public interview preview escapes text, sets canonical metadata and signs its image', async () => {
  const { response, calls } = await runPreview(
    `/.netlify/functions/resource-preview?id=${UUID}&kind=post`,
    () => [{
      body: 'Une interview\npublique <KOMYA>.',
      category: 'Interview',
      author_name: 'Aline & K.',
      network_name: null,
      image_path: 'owner/post/cover.jpg',
    }],
  );
  const html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /<title>Interview de Aline &amp; K\.<\/title>/);
  assert.match(html, /content="Une interview publique &lt;KOMYA&gt;\."/);
  assert.match(html, /preview-image-token/);
  assert.match(html, new RegExp(`canonical" href="https://komya\\.example/post/${UUID}"`));
  assert.equal(calls.signedImages, 1);
});

test('public interview preview falls back to the current public Storage URL without a server key', async () => {
  const { response, calls } = await runPreview(
    `/.netlify/functions/resource-preview?id=${UUID}&kind=post`,
    () => [{
      body: 'Interview publique.',
      category: 'Interview',
      author_name: 'Membre KOMYA',
      network_name: null,
      image_path: 'owner/post/cover.jpg',
    }],
    { SUPABASE_SERVICE_ROLE_KEY: null },
  );
  const html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /storage\/v1\/object\/public\/post-media\/owner\/post\/cover\.jpg/);
  assert.equal(calls.signedImages, 0);
});


test('author-opted-in regular posts receive public share metadata', async () => {
  const { response } = await runPreview(
    `/.netlify/functions/resource-preview?id=${UUID}&kind=post`,
    () => [{
      body: 'Une publication que son auteur a choisi de partager publiquement.',
      category: 'Conseils et pratiques',
      author_name: 'Membre KOMYA',
      network_name: null,
      image_path: null,
    }],
  );
  const html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /<title>Conseils et pratiques \| KOMYA<\/title>/);
  assert.match(html, /content="Une publication que son auteur a choisi de partager publiquement\."/);
});

test('private or unavailable posts receive generic metadata and no signed image', async () => {
  const { response, calls } = await runPreview(
    `/.netlify/functions/resource-preview?id=${UUID}&kind=post`,
    () => [],
  );
  const html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /<title>KOMYA - Le réseau des entrepreneurs qui avancent\.<\/title>/);
  assert.doesNotMatch(html, /PRIVATE POST CONTENT/);
  assert.ok(html.includes('property="og:image" content="https://komya.example/icons/icon-512.png"'));
  assert.equal(calls.signedImages, 0);
});


test('homepage preview uses the incoming host for canonical and Open Graph URLs', async () => {
  const { response } = await runPreview('/', () => []);
  const html = await response.text();
  assert.equal(response.status, 200);
  assert.ok(html.includes('property="og:url" content="https://komya.example/'));
  assert.ok(html.includes('property="og:image" content="https://komya.example/icons/icon-512.png"'));
  assert.ok(html.includes('<link rel="canonical" href="https://komya.example/'));
});

test('public resource preview contains only its title and summary', async () => {
  const { response, calls } = await runPreview(
    `/.netlify/functions/resource-preview?id=${UUID}&kind=resource`,
    () => [{ title: 'Guide & outils', summary: 'Résumé public.' }],
  );
  const html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /<title>Guide &amp; outils \| KOMYA<\/title>/);
  assert.match(html, /content="Résumé public\."/);
  assert.match(html, /icons\/icon-512\.png/);
  assert.equal(calls.signedImages, 0);
});
