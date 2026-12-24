import { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import { callFn } from './lib/functions';
import { logoFull } from './logos';
import AuthScreen from './components/AuthScreen';
import Feed from './components/Feed';
import Reseau from './components/Reseau';
import Challenges from './components/Challenges';
import Resources from './components/Resources';
import Messages from './components/Messages';
import Notifications from './components/Notifications';
import Admin from './components/Admin';
import ProfileForm from './components/ProfileForm';
import PostComposer from './components/PostComposer';
import Legal from './components/Legal';
import Share from './components/Share';
import InstallPrompt from './components/InstallPrompt';
import Onboarding from './components/Onboarding';

type Tab = 'home' | 'network' | 'publier' | 'challenges' | 'resources' | 'messages' | 'notifications' | 'profile' | 'legal' | 'admin';

function resourceIdFromLocation(): string | null {
  const match = window.location.pathname.match(/^\/resource\/([^/]+)\/?$/);
  if (match) {
    try { return decodeURIComponent(match[1]); } catch { return null; }
  }
  return new URLSearchParams(window.location.search).get('resource');
}

function postIdFromLocation(): string | null {
  const match = window.location.pathname.match(/^\/(?:post|network-post)\/([^/]+)\/?$/);
  if (match) {
    try { return decodeURIComponent(match[1]); } catch { return null; }
  }
  const params = new URLSearchParams(window.location.search);
  return params.get('interview') || params.get('post');
}

function commentIdFromLocation(): string | null {
  return new URLSearchParams(window.location.search).get('comment');
}

function conversationIdFromLocation(): string | null {
  return new URLSearchParams(window.location.search).get('conversation');
}
function networkIdFromLocation(): string | null {
  const match = window.location.pathname.match(/^\/(?:group|network)\/([^/]+)\/?$/);
  if (!match) return null;
  try { return decodeURIComponent(match[1]); } catch { return null; }
}
function profileIdFromLocation(): string | null {
  const match = window.location.pathname.match(/^\/profile\/([^/]+)\/?$/);
  if (!match) return null;
  try { return decodeURIComponent(match[1]); } catch { return null; }
}
const TABS: [Tab, string, string][] = [['home', '🏠', 'Accueil'], ['network', '👥', 'Réseau'], ['publier', '➕', 'Publier'], ['challenges', '🎯', 'Défis'], ['resources', '📚', 'Ressources']];

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [tab, setTab] = useState<Tab>(() => resourceIdFromLocation() ? 'resources' : conversationIdFromLocation() ? 'messages' : networkIdFromLocation() || profileIdFromLocation() ? 'network' : 'home');
  const [roles, setRoles] = useState<string[]>([]);
  const [unread, setUnread] = useState(0);
  const [resourceId, setResourceId] = useState<string | null>(() => resourceIdFromLocation());
  const [startOn, setStartOn] = useState<'provider' | null>(null);
  const [resourcesVisited, setResourcesVisited] = useState(false);
  const [targetPostId, setTargetPostId] = useState<string | null>(() => postIdFromLocation());
  const [targetCommentId, setTargetCommentId] = useState<string | null>(() => commentIdFromLocation());
  const [targetConversationId, setTargetConversationId] = useState<string | null>(() => conversationIdFromLocation());
  const [targetNetworkId, setTargetNetworkId] = useState<string | null>(() => networkIdFromLocation());
  const [targetProfileId, setTargetProfileId] = useState<string | null>(() => profileIdFromLocation());
  const uid = session?.user.id;

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  const refreshUnread = useCallback(async () => {
    if (!uid) return;
    const { count } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', uid).is('read_at', null);
    setUnread(count ?? 0);
  }, [uid]);

  useEffect(() => {
    if (!uid) { setRoles([]); setUnread(0); return; }
    void supabase.from('user_roles').select('role').eq('user_id', uid).then(({ data }) => setRoles((data ?? []).map(r => r.role as string)));
    void refreshUnread();
    const ch = supabase.channel(`notif-${uid}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${uid}` }, () => void refreshUnread())
      .subscribe();
    void supabase.rpc('komya_mark_delivered');
    const inbox = supabase.channel(`inbox-${uid}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, payload => { if ((payload.new as { sender_id?: string }).sender_id !== uid) void supabase.rpc('komya_mark_delivered'); })
      .subscribe();
    return () => { void supabase.removeChannel(ch); void supabase.removeChannel(inbox); };
  }, [uid, refreshUnread]);

  const clearResource = useCallback(() => {
    setResourceId(null); setStartOn(null);
    if (window.location.pathname.startsWith('/resource/') || new URLSearchParams(window.location.search).has('resource')) window.history.replaceState({}, '', '/');
  }, []);
  const openResource = useCallback((id: string) => {
    setTargetPostId(null); setTargetCommentId(null); setTargetConversationId(null);
    setTargetNetworkId(null); setTargetProfileId(null); setStartOn(null);
    setResourceId(id); setTab('resources');
    window.history.pushState({}, '', `/resource/${encodeURIComponent(id)}`);
  }, []);
  const navigateNotification = useCallback((type: string, id: string) => {
    const clearTargets = () => {
      setResourceId(null); setStartOn(null);
      setTargetPostId(null); setTargetCommentId(null); setTargetConversationId(null);
      setTargetNetworkId(null); setTargetProfileId(null);
    };
    if (type === 'comment') {
      void supabase.from('comments').select('post_id').eq('id', id).maybeSingle().then(({ data, error }) => {
        if (error || !data?.post_id) return;
        clearTargets();
        setTargetPostId(data.post_id); setTargetCommentId(id); setTab('home');
        window.history.pushState({}, '', `/post/${encodeURIComponent(data.post_id)}?comment=${encodeURIComponent(id)}`);
      });
      return;
    }
    if (type === 'post') {
      clearTargets();
      setTargetPostId(id); setTab('home');
      window.history.pushState({}, '', `/post/${encodeURIComponent(id)}`);
      return;
    }
    if (type === 'resource') {
      openResource(id);
      return;
    }
    if (type === 'conversation') {
      clearTargets();
      setTargetConversationId(id); setTab('messages');
      window.history.pushState({}, '', `/?conversation=${encodeURIComponent(id)}`); return;
    }
    if (type === 'group' || type === 'network') {
      clearTargets();
      setTargetNetworkId(id); setTab('network');
      window.history.pushState({}, '', `/group/${encodeURIComponent(id)}`); return;
    }
    if (type === 'profile') {
      clearTargets();
      setTargetProfileId(id); setTab('network');
      window.history.pushState({}, '', `/profile/${encodeURIComponent(id)}`); return;
    }
  }, [openResource]);

  useEffect(() => {
    const handlePopState = () => {
      const id = resourceIdFromLocation();
      const postId = postIdFromLocation();
      const conversationId = conversationIdFromLocation();
      const commentId = commentIdFromLocation();
      const networkId = networkIdFromLocation();
      const profileId = profileIdFromLocation();
      setResourceId(id); setStartOn(null);
      setTargetPostId(postId); setTargetConversationId(conversationId);
      setTargetNetworkId(networkId); setTargetProfileId(profileId); setTargetCommentId(commentId);
      if (id) setTab('resources');
      else if (conversationId) setTab('messages');
      else if (networkId || profileId) setTab('network');
      else setTab('home');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const handlePushNavigation = (event: MessageEvent) => {
      const data = event.data as { type?: string; entityType?: string; entityId?: string } | null;
      if (data?.type === 'KOMYA_PUSH_NAVIGATE' && data.entityType && data.entityId) {
        navigateNotification(data.entityType, data.entityId);
      }
    };
    navigator.serviceWorker.addEventListener('message', handlePushNavigation);
    return () => navigator.serviceWorker.removeEventListener('message', handlePushNavigation);
  }, [navigateNotification]);

  useEffect(() => { if (tab === 'resources') setResourcesVisited(true); }, [tab]);

  async function deleteAccount() {
    if (!window.confirm('Supprimer définitivement ton compte KOMYA ? Tes publications, commentaires et participations seront perdus. Cette action est irréversible.')) return;
    if (!window.confirm('Dernière confirmation : tu ne pourras plus te connecter avec cet e-mail. Supprimer ?')) return;
    const m = await callFn('delete-account', {});
    if (m) { window.alert('Suppression impossible pour le moment : ' + m); return; }
    await supabase.auth.signOut();
  }

  if (!ready) return <main className="auth"><p>Chargement…</p></main>;
  if (!session || recovery || !uid) return <AuthScreen recovery={recovery} onDone={() => setRecovery(false)} />;

  const staff = roles.length > 0;
  return (
    <>
      <header>
        <img src={logoFull} alt="KOMYA" className="logo" />
        <nav>
          <button className="secondary" aria-label="Messages" onClick={() => setTab('messages')}>💬</button>
          <button className="secondary" aria-label="Notifications" onClick={() => setTab('notifications')}>🔔{unread > 0 ? ` ${unread}` : ''}</button>
          {staff && <button className="secondary" aria-label="Administration" onClick={() => setTab('admin')}>⚙️</button>}
          <button className="secondary" aria-label="Profil" onClick={() => setTab('profile')}>👤</button>
        </nav>
      </header>
      <main className="main">
        <InstallPrompt />
        {tab === 'home' && (
          <>
            <Onboarding userId={uid} resourcesVisited={resourcesVisited} go={(t) => setTab(t as Tab)} />
            <Feed userId={uid} staff={staff} initialPost={targetPostId} initialCommentId={targetCommentId} onClearInitialPost={() => { setTargetPostId(null); setTargetCommentId(null); if (/^\/(post|network-post)\//.test(window.location.pathname) || new URLSearchParams(window.location.search).has('post') || new URLSearchParams(window.location.search).has('interview')) window.history.replaceState({}, '', '/'); }} onGo={(t) => setTab(t)} />
          </>
        )}
        {tab === 'network' && <Reseau userId={uid} onOpenResource={openResource} initialNetworkId={targetNetworkId} initialProfileId={targetProfileId} onClearDeepLink={() => { setTargetNetworkId(null); setTargetProfileId(null); if (/^\/(group|network|profile)\//.test(window.location.pathname)) window.history.replaceState({}, '', '/'); }} />}
        {tab === 'publier' && (
          <>
            <h2>Publier</h2>
            <PostComposer userId={uid} networkId={null} onPosted={() => { setTab('home'); }} />
            <p><small>Ta publication apparaîtra sur l'accueil. Pour publier dans un réseau, ouvre d'abord ce réseau.</small></p>
          </>
        )}
        {tab === 'challenges' && <Challenges userId={uid} />}
        {tab === 'resources' && <div><Resources userId={uid} initialResource={resourceId} startOn={startOn} onClearInitial={clearResource} /></div>}
        {tab === 'messages' && <Messages userId={uid} onRead={() => void refreshUnread()} initialConversation={targetConversationId} onClearInitialConversation={() => {
          setTargetConversationId(null);
          if (new URLSearchParams(window.location.search).has('conversation')) window.history.replaceState({}, '', '/');
        }} />}
        {tab === 'notifications' && <Notifications userId={uid} onChange={() => void refreshUnread()} onNavigate={navigateNotification} />}
        {tab === 'admin' && staff && <Admin isAdmin={roles.includes('admin')} />}
        {tab === 'legal' && <Legal />}
        {tab === 'profile' && (
          <>
            <ProfileForm userId={uid} />
            <div className="card">
              <b>🏪 Espace prestataire</b>
              <p><small>Publie tes formations, outils ou services, et suis les accès, les avis et les signalements.</small></p>
              <button onClick={() => { setStartOn('provider'); setTab('resources'); }}>Ouvrir mon espace prestataire</button>
            </div>
            <Share userId={uid} />
            <button className="secondary" onClick={() => setTab('legal')}>Confidentialité et conditions d'utilisation</button>
            <button className="secondary" onClick={() => void supabase.auth.signOut()}>Se déconnecter</button>
            <button className="secondary" onClick={() => void deleteAccount()}>Supprimer mon compte</button>
          </>
        )}
      </main>
      <div className="tabbar">
        {TABS.map(([k, icon, label]) => (
          <button key={k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>
            <span style={{ fontSize: 20, display: 'block' }}>{icon}</span>{label}
          </button>
        ))}
      </div>
    </>
  );
}
