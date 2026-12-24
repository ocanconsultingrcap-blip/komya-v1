import test from 'node:test';
import assert from 'node:assert/strict';
import { createECDH, createDecipheriv, hkdfSync, webcrypto, randomBytes } from 'node:crypto';
import { createVapidToken, encryptPush } from '../../supabase/functions/push-dispatch/crypto.ts';

const b64url = value => Buffer.from(value).toString('base64url');
const hkdf = (ikm, salt, info, length) =>
  Buffer.from(hkdfSync('sha256', Buffer.from(ikm), Buffer.from(salt), Buffer.from(info), length));

test('Edge Function VAPID token has a verifiable ES256 signature and correct audience', async () => {
  const server = createECDH('prime256v1');
  server.generateKeys();
  const publicKey = server.getPublicKey(undefined, 'uncompressed');
  const token = await createVapidToken(
    'https://fcm.googleapis.com/wp/test-endpoint',
    b64url(publicKey),
    b64url(server.getPrivateKey()),
    'https://komya.netlify.app',
  );
  const [header, claims, signature] = token.split('.');
  assert.equal(JSON.parse(Buffer.from(header, 'base64url')).alg, 'ES256');
  const payload = JSON.parse(Buffer.from(claims, 'base64url'));
  assert.equal(payload.aud, 'https://fcm.googleapis.com');
  assert.equal(payload.sub, 'https://komya.netlify.app');
  assert.ok(payload.exp > Math.floor(Date.now() / 1000));
  const jwk = {
    kty: 'EC',
    crv: 'P-256',
    x: b64url(publicKey.subarray(1, 33)),
    y: b64url(publicKey.subarray(33, 65)),
    ext: true,
    key_ops: ['verify'],
  };
  const verifier = await webcrypto.subtle.importKey('jwk', jwk, {
    name: 'ECDSA',
    namedCurve: 'P-256',
  }, false, ['verify']);
  const valid = await webcrypto.subtle.verify(
    { name: 'ECDSA', hash: 'SHA-256' },
    verifier,
    Buffer.from(signature, 'base64url'),
    Buffer.from(`${header}.${claims}`),
  );
  assert.equal(valid, true);
});

test('Edge Function Web Push AES-128-GCM payload decrypts to original JSON', async () => {
  const receiver = createECDH('prime256v1');
  receiver.generateKeys();
  const receiverPublic = receiver.getPublicKey(undefined, 'uncompressed');
  const authSecret = randomBytes(16);
  const payload = { notificationId: 'test-notification', title: 'KOMYA', body: 'Une alerte', entityType: 'post', entityId: 'post-id' };

  const record = await encryptPush({
    p256dh: b64url(receiverPublic),
    auth: b64url(authSecret),
  }, payload);

  const recordBytes = Buffer.from(record);
  assert.equal(recordBytes.readUInt32BE(16), 4096);
  const keyLength = recordBytes[20];
  assert.equal(keyLength, 65);
  const salt = recordBytes.subarray(0, 16);
  const senderPublic = recordBytes.subarray(21, 21 + keyLength);
  const ciphertext = recordBytes.subarray(21 + keyLength);
  const sharedSecret = receiver.computeSecret(senderPublic);
  const keyInfo = Buffer.concat([
    Buffer.from('WebPush: info\0', 'utf8'),
    receiverPublic,
    senderPublic,
  ]);
  const ikm = hkdf(sharedSecret, authSecret, keyInfo, 32);
  const contentKey = hkdf(ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16);
  const nonce = hkdf(ikm, salt, Buffer.from('Content-Encoding: nonce\0'), 12);
  const decipher = createDecipheriv('aes-128-gcm', contentKey, nonce);
  decipher.setAuthTag(ciphertext.subarray(-16));
  const plaintext = Buffer.concat([
    decipher.update(ciphertext.subarray(0, -16)),
    decipher.final(),
  ]);
  assert.equal(plaintext.at(-1), 2);
  assert.deepEqual(JSON.parse(plaintext.subarray(0, -1)), payload);
});
