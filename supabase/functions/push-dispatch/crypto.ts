const encoder = new TextEncoder();

function asBufferSource(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  return copy.buffer;
}

function b64url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromB64url(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const result = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

async function hkdf(
  ikm: Uint8Array,
  salt: Uint8Array,
  info: Uint8Array,
  length: number,
): Promise<ArrayBuffer> {
  const key = await crypto.subtle.importKey("raw", asBufferSource(ikm), "HKDF", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({
    name: "HKDF",
    hash: "SHA-256",
    salt: asBufferSource(salt),
    info: asBufferSource(info),
  }, key, length * 8);
  return new Uint8Array(bits);
}

export async function createVapidToken(
  endpoint: string,
  publicKeyText: string,
  privateKeyText: string,
  subject = "https://komya.netlify.app",
): Promise<string> {
  const publicKey = fromB64url(publicKeyText);
  const privateKey = fromB64url(privateKeyText);
  if (publicKey.length !== 65 || publicKey[0] !== 4 || privateKey.length !== 32) {
    throw new Error("Invalid VAPID key material");
  }
  const jwk = {
    kty: "EC",
    crv: "P-256",
    x: b64url(publicKey.subarray(1, 33)),
    y: b64url(publicKey.subarray(33, 65)),
    d: b64url(privateKey),
    ext: true,
    key_ops: ["sign"],
  };
  const signingKey = await crypto.subtle.importKey("jwk", jwk, {
    name: "ECDSA",
    namedCurve: "P-256",
  }, false, ["sign"]);
  const header = b64url(encoder.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64url(encoder.encode(JSON.stringify({
    aud: new URL(endpoint).origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60,
    sub: subject,
  })));
  const unsigned = `${header}.${claims}`;
  const signature = await crypto.subtle.sign({
    name: "ECDSA",
    hash: "SHA-256",
  }, signingKey, asBufferSource(encoder.encode(unsigned)));
  return `${unsigned}.${b64url(new Uint8Array(signature))}`;
}

export async function encryptPush(
  subscription: { p256dh: string; auth: string },
  payload: Record<string, unknown>,
): Promise<Uint8Array> {
  const userPublic = fromB64url(subscription.p256dh);
  const authSecret = fromB64url(subscription.auth);
  if (userPublic.length !== 65 || userPublic[0] !== 4 || authSecret.length < 16) {
    throw new Error("Invalid push subscription keys");
  }
  const userKey = await crypto.subtle.importKey("raw", asBufferSource(userPublic), {
    name: "ECDH",
    namedCurve: "P-256",
  }, false, []);
  const ephemeral = await crypto.subtle.generateKey({
    name: "ECDH",
    namedCurve: "P-256",
  }, true, ["deriveBits"]);
  const serverPublic = new Uint8Array(await crypto.subtle.exportKey("raw", ephemeral.publicKey));
  const sharedSecret = new Uint8Array(await crypto.subtle.deriveBits({
    name: "ECDH",
    public: userKey,
  }, ephemeral.privateKey, 256));

  const keyInfo = concat(encoder.encode("WebPush: info\0"), userPublic, serverPublic);
  const inputKeyMaterial = await hkdf(sharedSecret, authSecret, keyInfo, 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const contentKey = await hkdf(
    inputKeyMaterial, salt, encoder.encode("Content-Encoding: aes128gcm\0"), 16,
  );
  const nonce = await hkdf(
    inputKeyMaterial, salt, encoder.encode("Content-Encoding: nonce\0"), 12,
  );
  const json = encoder.encode(JSON.stringify(payload));
  if (json.length > 3800) throw new Error("Push payload is too large");
  const plaintext = concat(json, new Uint8Array([2]));
  const aesKey = await crypto.subtle.importKey("raw", asBufferSource(contentKey), "AES-GCM", false, ["encrypt"]);
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({
    name: "AES-GCM",
    iv: asBufferSource(nonce),
    tagLength: 128,
  }, aesKey, asBufferSource(plaintext)));
  const recordSize = new Uint8Array([0, 0, 16, 0]);
  return asBufferSource(concat(salt, recordSize, new Uint8Array([serverPublic.length]), serverPublic, ciphertext));
}
