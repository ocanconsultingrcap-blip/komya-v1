import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';

type N = { id: string; title: string; body: string | null; kind: string; created_at: string; read_at: string | null; actor_id: string | null; entity_type: string | null; entity_id: string | null };

const PICTOS: Record<string, string> = {
  comment: '💬', reply: '💬', reaction: '👍', like: '👍',
  challenge: '🎯', challenge_new: '🎯', challenge_completed: '🏁',
  announcement: '📢', pin: '📌', network: '👥', message: '✉️',
  live: '🔴', system: '📢',
};


function decodeVapidKey(value: string): Uint8Array {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - normalized.length % 4) % 4);
  const raw = atob(padded);
  return Uint8Array.from(raw, char => char.charCodeAt(0));
}

function PushNotifications({ userId }: { userId: string }) {
  const publicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY || '';
  const [supported, setSupported] = useState<boolean | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const canPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    setSupported(canPush);
    if (!canPush) return;
    let active = true;
    void (async () => {
      try {
        const registration = await navigator.serviceWorker.getRegistration();
        const subscription = await registration?.pushManager.getSubscription();
        if (!subscription) {
          if (active) setEnabled(false);
          return;
        }
        // A browser subscription can survive a KOMYA account switch. It is only
        // enabled for the account that owns the endpoint in Supabase.
        const { data, error } = await supabase.from('push_subscriptions')
          .select('id').eq('user_id', userId).eq('endpoint', subscription.endpoint).maybeSingle();
        if (active) {
          setEnabled(!error && Boolean(data));
          if (!error && !data) setMessage('Cet appareil doit être associé à ce compte pour recevoir ses notifications.');
        }
      } catch {
        if (active) setEnabled(false);
      }
    })();
    return () => { active = false; };
  }, [userId]);

  async function enable() {
    setBusy(true);
    setMessage('');
    try {
      if (!publicKey) throw new Error('La configuration des notifications en arrière-plan n’est pas encore terminée.');
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
        throw new Error('Ce navigateur ne prend pas en charge les notifications en arrière-plan.');
      }
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        throw new Error(permission === 'denied'
          ? 'Les notifications sont bloquées dans les réglages du navigateur.'
          : 'Autorise les notifications pour les activer.');
      }
      let registration = await navigator.serviceWorker.getRegistration();
      if (!registration) registration = await navigator.serviceWorker.register('/sw.js');
      let subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        // Never leave a device subscribed to a previous KOMYA account.
        const { data: owned, error: lookupError } = await supabase.from('push_subscriptions')
          .select('id').eq('user_id', userId).eq('endpoint', subscription.endpoint).maybeSingle();
        if (lookupError) throw lookupError;
        if (!owned) {
          await subscription.unsubscribe();
          subscription = null;
        }
      }
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: decodeVapidKey(publicKey) as BufferSource,
        });
      }
      const json = subscription.toJSON();
      if (!json.keys?.p256dh || !json.keys.auth) throw new Error('Le navigateur a fourni un abonnement incomplet.');
      const { error: saveError } = await supabase.from('push_subscriptions').upsert({
        user_id: userId,
        endpoint: subscription.endpoint,
        p256dh: json.keys.p256dh,
        auth: json.keys.auth,
      }, { onConflict: 'endpoint' });
      if (saveError) {
        await subscription.unsubscribe();
        throw saveError;
      }
      setEnabled(true);
      setMessage('Notifications activées sur cet appareil.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : frError(err));
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    setMessage('');
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        const { error: deleteError } = await supabase.from('push_subscriptions')
          .delete().eq('user_id', userId).eq('endpoint', subscription.endpoint);
        if (deleteError) throw deleteError;
        await subscription.unsubscribe();
      }
      setEnabled(false);
      setMessage('Notifications désactivées sur cet appareil.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : frError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card">
      <b>🔔 Notifications en arrière-plan</b>
      <p><small>Reçois les alertes KOMYA même lorsque l’application n’est pas ouverte. L’autorisation est propre à cet appareil et à ce navigateur.</small></p>
      {supported === false && <p><small>Ce navigateur ne prend pas en charge les notifications push.</small></p>}
      {supported && !publicKey && <p><small>La configuration technique doit encore être finalisée avant l’activation.</small></p>}
      {supported && publicKey && (
        <button className={enabled ? 'secondary' : ''} disabled={busy} onClick={() => void (enabled ? disable() : enable())}>
          {busy ? 'Patiente…' : enabled ? 'Désactiver sur cet appareil' : 'Activer les notifications'}
        </button>
      )}
      {message && <p role="status"><small>{message}</small></p>}
    </div>
  );
}

export default function Notifications({ userId, onChange, onNavigate }: { userId: string; onChange: () => void; onNavigate: (type: string, id: string) => void }) {
  const [list, setList] = useState<N[]>([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from('notifications').select('id,title,body,kind,created_at,read_at,actor_id,entity_type,entity_id')
      .eq('user_id', userId).order('created_at', { ascending: false }).limit(50);
    if (err) setError(frError(err)); else setList((data ?? []) as N[]);
  }, [userId]);
  useEffect(() => { void load(); }, [load]);

  async function markRead(id?: string) {
    let q = supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', userId).is('read_at', null);
    if (id) q = q.eq('id', id);
    const { error: err } = await q;
    if (err) setError(frError(err)); else { void load(); onChange(); }
  }

  async function openNotification(n: N) {
    if (!n.entity_type || !n.entity_id) { setError('Cette notification ne contient pas de destination.'); return; }
    if (!n.read_at) await markRead(n.id);

    // Older comment alerts stored the post ID instead of the comment ID.
    // Resolve only an unambiguous comment by the same author near notification time.
    if (n.kind === 'comment' && n.entity_type === 'post' && n.actor_id) {
      const createdAt = new Date(n.created_at).getTime();
      const from = new Date(createdAt - 2 * 60 * 1000).toISOString();
      const to = new Date(createdAt + 2 * 60 * 1000).toISOString();
      const { data: matches } = await supabase.from('comments').select('id')
        .eq('post_id', n.entity_id).eq('author_id', n.actor_id)
        .gte('created_at', from).lte('created_at', to)
        .is('deleted_at', null).limit(2);
      if (matches?.length === 1) {
        onNavigate('comment', matches[0].id);
        return;
      }
    }
    onNavigate(n.entity_type, n.entity_id);
  }

  return (
    <>
      <h2>Notifications</h2>
      <PushNotifications userId={userId} />
      {error && <p className="error" role="alert">{error}</p>}
      {list.some(n => !n.read_at) && <button className="secondary" onClick={() => void markRead()}>Tout marquer comme lu</button>}
      {list.length === 0 && <p>Aucune notification.</p>}
      {list.map(n => (
        <div className="card" key={n.id} role="button" tabIndex={0} onClick={() => void openNotification(n)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); void openNotification(n); } }} style={{ cursor: n.entity_type && n.entity_id ? 'pointer' : 'default', ...(n.read_at ? { opacity: 0.6 } : {}) }}>
          <b>{PICTOS[n.kind] ?? '🔔'} {n.title}</b>
          {n.body && <p>{n.body}</p>}
          <small>{new Date(n.created_at).toLocaleString('fr-FR')}</small>{' '}
          {!n.read_at && <button className="secondary" onClick={e => { e.stopPropagation(); void markRead(n.id); }}>Marquer comme lue</button>}
        </div>
      ))}
    </>
  );
}
