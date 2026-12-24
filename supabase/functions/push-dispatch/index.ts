// KOMYA background push dispatcher.
// Supabase Edge Function avoids the new Netlify project's team-login perimeter.
// Deploy with verify_jwt=false; this handler authenticates every request using
// the independent shared secret stored in Supabase Vault and Edge Function secrets.

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function env(name: string): string {
  return Deno.env.get(name) || "";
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

function safeEqual(left: string, right: string): boolean {
  if (!left || !right || left.length !== right.length) return false;
  let difference = 0;
  for (let i = 0; i < left.length; i += 1) difference |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return difference === 0;
}

async function hkdf(
  ikm: Uint8Array,
  salt: Uint8Array,
  info: Uint8Array,
  length: number,
): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({
    name: "HKDF",
    hash: "SHA-256",
    salt,
    info,
  }, key, length * 8);
  return new Uint8Array(bits);
}

async function createVapidToken(
  endpoint: string,
  publicKeyText: string,
  privateKeyText: string,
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
    sub: env("VAPID_SUBJECT") || "https://komya.netlify.app",
  })));
  const unsigned = `${header}.${claims}`;
  const signature = await crypto.subtle.sign({
    name: "ECDSA",
    hash: "SHA-256",
  }, signingKey, encoder.encode(unsigned));
  return `${unsigned}.${b64url(new Uint8Array(signature))}`;
}

async function encryptPush(
  subscription: { p256dh: string; auth: string },
  payload: Record<string, unknown>,
): Promise<Uint8Array> {
  const userPublic = fromB64url(subscription.p256dh);
  const authSecret = fromB64url(subscription.auth);
  if (userPublic.length !== 65 || userPublic[0] !== 4 || authSecret.length < 16) {
    throw new Error("Invalid push subscription keys");
  }
  const userKey = await crypto.subtle.importKey("raw", userPublic, {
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

  const keyInfo = concat(
    encoder.encode("WebPush: info\0"),
    userPublic,
    serverPublic,
  );
  const inputKeyMaterial = await hkdf(sharedSecret, authSecret, keyInfo, 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const contentKey = await hkdf(
    inputKeyMaterial,
    salt,
    encoder.encode("Content-Encoding: aes128gcm\0"),
    16,
  );
  const nonce = await hkdf(
    inputKeyMaterial,
    salt,
    encoder.encode("Content-Encoding: nonce\0"),
    12,
  );
  const json = encoder.encode(JSON.stringify(payload));
  if (json.length > 3800) throw new Error("Push payload is too large");
  const plaintext = concat(json, new Uint8Array([2]));
  const aesKey = await crypto.subtle.importKey("raw", contentKey, "AES-GCM", false, ["encrypt"]);
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({
    name: "AES-GCM",
    iv: nonce,
    tagLength: 128,
  }, aesKey, plaintext));
  const recordSize = new Uint8Array([0, 0, 16, 0]);
  return concat(salt, recordSize, new Uint8Array([serverPublic.length]), serverPublic, ciphertext);
}

async function supabaseRpc(name: string, args: Record<string, unknown>): Promise<any> {
  const baseUrl = env("SUPABASE_URL");
  const apiKey = env("SUPABASE_ANON_KEY") || env("SUPABASE_PUBLISHABLE_KEY");
  if (!baseUrl || !apiKey) throw new Error("Supabase Edge Function API configuration is missing");
  const response = await fetch(new URL(`/rest/v1/rpc/${name}`, baseUrl), {
    method: "POST",
    headers: {
      apikey: apiKey,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(args),
  });
  if (!response.ok) throw new Error(`Supabase RPC ${name} failed: ${response.status}`);
  return response.json();
}

async function sendOne(
  subscription: { endpoint: string; p256dh: string; auth: string },
  payload: Record<string, unknown>,
  publicKey: string,
  privateKey: string,
): Promise<"sent" | "expired"> {
  const endpoint = new URL(subscription.endpoint);
  const host = endpoint.hostname.toLowerCase();
  const allowedHost = host === "fcm.googleapis.com"
    || host === "updates.push.services.mozilla.com"
    || host === "push.services.mozilla.com"
    || host.endsWith(".push.services.mozilla.com")
    || host === "web.push.apple.com"
    || host.endsWith(".notify.windows.com");
  if (endpoint.protocol !== "https:" || !allowedHost) throw new Error("Untrusted push endpoint");
  const token = await createVapidToken(subscription.endpoint, publicKey, privateKey);
  const body = await encryptPush(subscription, payload);
  const response = await fetch(subscription.endpoint, {
    method: "POST",
    headers: {
      Authorization: `vapid t=${token}, k=${publicKey}`,
      "Content-Type": "application/octet-stream",
      "Content-Encoding": "aes128gcm",
      TTL: "86400",
      Urgency: "normal",
    },
    body,
  });
  if (response.status === 404 || response.status === 410) return "expired";
  if (!response.ok) throw new Error(`Push service returned ${response.status}`);
  return "sent";
}

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405 });
  const expectedSecret = env("PUSH_DISPATCH_SECRET");
  const suppliedSecret = request.headers.get("x-komya-push-secret") || "";
  if (!safeEqual(suppliedSecret, expectedSecret)) return new Response("Unauthorized", { status: 401 });

  const publicKey = env("VAPID_PUBLIC_KEY");
  const privateKey = env("VAPID_PRIVATE_KEY");
  if (!publicKey || !privateKey) {
    return Response.json({ error: "Push service is not configured" }, { status: 503 });
  }

  try {
    const body = await request.json();
    const notificationId = String(body?.notification_id || "");
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(notificationId)) {
      return Response.json({ error: "Invalid notification id" }, { status: 400 });
    }

    const delivery = await supabaseRpc("komya_get_push_delivery", {
      p_notification_id: notificationId,
      p_secret: expectedSecret,
    });
    const notification = delivery?.notification;
    if (!notification) return Response.json({ error: "Notification not found" }, { status: 404 });
    const subscriptions = Array.isArray(delivery.subscriptions) ? delivery.subscriptions : [];
    const payload = {
      notificationId: notification.id,
      title: String(notification.title || "KOMYA").slice(0, 100),
      body: String(notification.body || "Tu as une nouvelle notification.").slice(0, 180),
      entityType: notification.entity_type || null,
      entityId: notification.entity_id || null,
      postId: delivery.post_id || null,
    };

    let sent = 0;
    let expired = 0;
    let failed = 0;
    await Promise.all(subscriptions.map(async (subscription: any) => {
      try {
        const result = await sendOne(subscription, payload, publicKey, privateKey);
        if (result === "expired") {
          expired += 1;
          await supabaseRpc("komya_delete_expired_push_subscription", {
            p_subscription_id: subscription.id,
            p_secret: expectedSecret,
          });
        } else sent += 1;
      } catch (error) {
        failed += 1;
        console.error("KOMYA push delivery failed:", error instanceof Error ? error.message : "unknown error");
      }
    }));
    return Response.json({ ok: true, sent, expired, failed });
  } catch (error) {
    console.error("KOMYA push dispatch failed:", error instanceof Error ? error.message : "unknown error");
    return Response.json({ error: "Push dispatch failed" }, { status: 500 });
  }
});
