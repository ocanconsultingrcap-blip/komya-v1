import { randomBytes, timingSafeEqual, webcrypto } from 'node:crypto';

const encoder = new TextEncoder();
const subtle = webcrypto.subtle;

function env(name) {
  try {
    return globalThis.Netlify?.env?.get(name) || process.env?.[name] || '';
  } catch {
    return process.env?.[name] || '';
  }
}

function base64url(value) {
  return Buffer.from(value).toString('base64url');
}

function decodeBase64url(value) {
  return Buffer.from(value, 'base64url');
}

function safeEqual(left, right) {
  const a = Buffer.from(left || '');
  const b = Buffer.from(right || '');
  return a.length === b.length && a.length > 0 && timingSafeEqual(a, b);
}

async function hkdf(ikm, salt, info, length) {
  const key = await subtle.importKey('raw', Buffer.from(ikm), 'HKDF', false, ['deriveBits']);
  const bits = await subtle.deriveBits({
    name: 'HKDF',
    hash: 'SHA-256',
    salt: Buffer.from(salt),
    info: Buffer.from(info),
  }, key, length * 8);
  return Buffer.from(bits);
}

async function createVapidToken(endpoint, publicKeyText, privateKeyText) {
  const publicKey = decodeBase64url(publicKeyText);
  const privateKey = decodeBase64url(privateKeyText);
  if (publicKey.length !== 65 || publicKey[0] !== 4 || privateKey.length !== 32) {
    throw new Error('Invalid VAPID key material');
  }
  const jwk = {
    kty: 'EC',
    crv: 'P-256',
    x: base64url(publicKey.subarray(1, 33)),
    y: base64url(publicKey.subarray(33, 65)),
    d: base64url(privateKey),
    ext: true,
    key_ops: ['sign'],
  };
  const signingKey = await subtle.importKey('jwk', jwk, {
    name: 'ECDSA',
    namedCurve: 'P-256',
  }, false, ['sign']);
  const header = base64url(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const claims = base64url(JSON.stringify({
    aud: new URL(endpoint).origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60,
    sub: env('VAPID_SUBJECT') || 'https://komya.netlify.app',
  }));
  const unsigned = `${header}.${claims}`;
  const signature = await subtle.sign({
    name: 'ECDSA',
    hash: 'SHA-256',
  }, signingKey, encoder.encode(unsigned));
  return `${unsigned}.${base64url(signature)}`;
}

async function encryptPush(subscription, payload) {
  const userPublic = decodeBase64url(subscription.p256dh);
  const authSecret = decodeBase64url(subscription.auth);
  if (userPublic.length !== 65 || userPublic[0] !== 4 || authSecret.length < 16) {
    throw new Error('Invalid push subscription keys');
  }

  const userKey = await subtle.importKey('raw', userPublic, {
    name: 'ECDH',
    namedCurve: 'P-256',
  }, false, []);

  const ephemeral = await subtle.generateKey({
    name: 'ECDH',
    namedCurve: 'P-256',
  }, true, ['deriveBits']);
  const serverPublic = Buffer.from(await subtle.exportKey('raw', ephemeral.publicKey));
  const sharedSecret = Buffer.from(await subtle.deriveBits({
    name: 'ECDH',
    public: userKey,
  }, ephemeral.privateKey, 256));

  const keyInfo = Buffer.concat([
    Buffer.from('WebPush: info\0', 'utf8'),
    userPublic,
    serverPublic,
  ]);
  const inputKeyMaterial = await hkdf(sharedSecret, authSecret, keyInfo, 32);
  const salt = randomBytes(16);
  const contentKey = await hkdf(inputKeyMaterial, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(inputKeyMaterial, salt, Buffer.from('Content-Encoding: nonce\0'), 12);

  const plaintext = Buffer.concat([Buffer.from(JSON.stringify(payload), 'utf8'), Buffer.from([2])]);
  if (plaintext.length > 3800) throw new Error('Push payload is too large');
  const aesKey = await subtle.importKey('raw', contentKey, 'AES-GCM', false, ['encrypt']);
  const ciphertext = Buffer.from(await subtle.encrypt({
    name: 'AES-GCM',
    iv: nonce,
    tagLength: 128,
  }, aesKey, plaintext));

  const recordSize = Buffer.alloc(4);
  recordSize.writeUInt32BE(4096, 0);
  return Buffer.concat([
    salt,
    recordSize,
    Buffer.from([serverPublic.length]),
    serverPublic,
    ciphertext,
  ]);
}

async function supabaseRows(baseUrl, serviceKey, table, params) {
  const url = new URL(`/rest/v1/${table}`, baseUrl);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  const response = await fetch(url, {
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      Accept: 'application/json',
    },
  });
  if (!response.ok) throw new Error(`Supabase read failed for ${table}: ${response.status}`);
  return response.json();
}

async function removeExpiredSubscription(baseUrl, serviceKey, id) {
  const url = new URL('/rest/v1/push_subscriptions', baseUrl);
  url.searchParams.set('id', `eq.${id}`);
  await fetch(url, {
    method: 'DELETE',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      Prefer: 'return=minimal',
    },
  });
}

async function sendOne(subscription, payload, publicKey, privateKey) {
  const endpoint = new URL(subscription.endpoint);
  const host = endpoint.hostname.toLowerCase();
  const allowedHost = host === 'fcm.googleapis.com'
    || host === 'updates.push.services.mozilla.com'
    || host === 'push.services.mozilla.com'
    || host.endsWith('.push.services.mozilla.com')
    || host === 'web.push.apple.com'
    || host.endsWith('.notify.windows.com');
  if (endpoint.protocol !== 'https:' || !allowedHost) throw new Error('Untrusted push endpoint');
  const token = await createVapidToken(subscription.endpoint, publicKey, privateKey);
  const body = await encryptPush(subscription, payload);
  const response = await fetch(subscription.endpoint, {
    method: 'POST',
    headers: {
      Authorization: `vapid t=${token}, k=${publicKey}`,
      'Content-Type': 'application/octet-stream',
      'Content-Encoding': 'aes128gcm',
      TTL: '86400',
      Urgency: 'normal',
    },
    body,
  });
  if (response.status === 404 || response.status === 410) return 'expired';
  if (!response.ok) throw new Error(`Push service returned ${response.status}`);
  return 'sent';
}

export default async (request) => {
  if (request.method !== 'POST') return new Response('Method Not Allowed', { status: 405 });
  const expectedSecret = env('PUSH_DISPATCH_SECRET');
  const suppliedSecret = request.headers.get('x-komya-push-secret') || '';
  if (!safeEqual(suppliedSecret, expectedSecret)) return new Response('Unauthorized', { status: 401 });

  const baseUrl = env('SUPABASE_URL') || env('VITE_SUPABASE_URL');
  const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY');
  const vapidPublicKey = env('VAPID_PUBLIC_KEY');
  const vapidPrivateKey = env('VAPID_PRIVATE_KEY');
  if (!baseUrl || !serviceKey || !vapidPublicKey || !vapidPrivateKey) {
    return Response.json({ error: 'Push service is not configured' }, { status: 503 });
  }

  try {
    const body = await request.json();
    const notificationId = String(body?.notification_id || '');
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(notificationId)) {
      return Response.json({ error: 'Invalid notification id' }, { status: 400 });
    }

    const rows = await supabaseRows(baseUrl, serviceKey, 'notifications', {
      select: 'id,user_id,title,body,kind,entity_type,entity_id',
      id: `eq.${notificationId}`,
      limit: '1',
    });
    const notification = rows[0];
    if (!notification) return Response.json({ error: 'Notification not found' }, { status: 404 });

    const subscriptions = await supabaseRows(baseUrl, serviceKey, 'push_subscriptions', {
      select: 'id,endpoint,p256dh,auth',
      user_id: `eq.${notification.user_id}`,
    });
    let commentPostId = null;
    if (notification.entity_type === 'comment' && notification.entity_id) {
      const comments = await supabaseRows(baseUrl, serviceKey, 'comments', {
        select: 'id,post_id',
        id: `eq.${notification.entity_id}`,
        limit: '1',
      });
      commentPostId = comments[0]?.post_id || null;
    }

    const payload = {
      notificationId: notification.id,
      title: String(notification.title || 'KOMYA').slice(0, 100),
      body: String(notification.body || 'Tu as une nouvelle notification.').slice(0, 180),
      entityType: notification.entity_type || null,
      entityId: notification.entity_id || null,
      postId: commentPostId,
    };

    let sent = 0;
    let expired = 0;
    let failed = 0;
    await Promise.all(subscriptions.map(async subscription => {
      try {
        const result = await sendOne(subscription, payload, vapidPublicKey, vapidPrivateKey);
        if (result === 'expired') {
          expired += 1;
          await removeExpiredSubscription(baseUrl, serviceKey, subscription.id);
        } else {
          sent += 1;
        }
      } catch (error) {
        failed += 1;
        console.error('KOMYA push delivery failed:', error instanceof Error ? error.message : 'unknown error');
      }
    }));

    return Response.json({ ok: true, sent, expired, failed });
  } catch (error) {
    console.error('KOMYA push dispatch failed:', error instanceof Error ? error.message : 'unknown error');
    return Response.json({ error: 'Push dispatch failed' }, { status: 500 });
  }
};
