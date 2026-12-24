// Supabase Edge Function: background Web Push dispatcher.
// Configure verify_jwt=false: the database webhook has no user JWT. This handler
// authenticates every request with the independent secret stored in Vault.

import { createVapidToken, encryptPush } from "./crypto.ts";

function env(name: string): string {
  return Deno.env.get(name) || "";
}

function safeEqual(left: string, right: string): boolean {
  if (!left || !right || left.length !== right.length) return false;
  let difference = 0;
  for (let i = 0; i < left.length; i += 1) difference |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return difference === 0;
}

function getApiKey(): string {
  const direct = env("SUPABASE_ANON_KEY")
    || env("VITE_SUPABASE_ANON_KEY")
    || env("SUPABASE_PUBLISHABLE_KEY");
  if (direct) return direct;
  const keys = env("SUPABASE_PUBLISHABLE_KEYS");
  if (keys) {
    try {
      const parsed = JSON.parse(keys);
      if (typeof parsed.default === "string") return parsed.default;
    } catch {
      // Fall through to a clear configuration error.
    }
  }
  return "";
}

async function supabaseRpc(name: string, args: Record<string, unknown>): Promise<any> {
  const baseUrl = env("SUPABASE_URL");
  const apiKey = getApiKey();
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
  subject: string,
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
  const token = await createVapidToken(
    subscription.endpoint,
    publicKey,
    privateKey,
    subject,
  );
  const body = await encryptPush(subscription, payload);
  const response = await fetch(subscription.endpoint, {
    method: "POST",
    redirect: "error",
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
  const suppliedSecret = request.headers.get("x-komya-push-secret") || "";
  if (!suppliedSecret) return new Response("Unauthorized", { status: 401 });

  try {
    const body = await request.json();
    const notificationId = String(body?.notification_id || "");
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(notificationId)) {
      return Response.json({ error: "Invalid notification id" }, { status: 400 });
    }
    // Both RPCs verify the shared secret against Supabase Vault. The Edge
    // Function therefore needs no duplicated dispatch secret or VAPID private
    // key in its environment.
    const delivery = await supabaseRpc("komya_get_push_delivery", {
      p_notification_id: notificationId,
      p_secret: suppliedSecret,
    });
    const vapid = await supabaseRpc("komya_get_push_vapid_config", {
      p_secret: suppliedSecret,
    });
    const publicKey = String(vapid?.public_key || "");
    const privateKey = String(vapid?.private_key || "");
    const subject = String(vapid?.subject || "https://komya.netlify.app");
    if (!publicKey || !privateKey) {
      return Response.json({ error: "Push service is not configured" }, { status: 503 });
    }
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
        const result = await sendOne(subscription, payload, publicKey, privateKey, subject);
        if (result === "expired") {
          expired += 1;
          await supabaseRpc("komya_delete_expired_push_subscription", {
            p_subscription_id: subscription.id,
            p_secret: suppliedSecret,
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
