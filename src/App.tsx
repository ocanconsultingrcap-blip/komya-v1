import './theme.css'; // NOUVEAU : On importe le fichier CSS du mode sombre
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
import PublicInterview from './components/PublicInterview';

type Tab = 'home' | 'network' | 'publier' | 'challenges' | 'resources' | 'messages' | 'notifications' | 'profile' | 'legal' | 'admin';
const TABS: [Tab, string, string][] = [['home', '🏠', 'Accueil'], ['network', '👥', 'Réseau'], ['publier', '➕', 'Publier'], ['challenges', '🎯', 'Défis'], ['resources', '📚', 'Ressources']];

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [tab, setTab] = useState<Tab>('home');
  const [roles, setRoles] = useState<string[]>([]);
  const [unread, setUnread] = useState(0);
  const [msgUnread, setMsgUnread] = useState(0);
  const [resourceId, setResourceId] = useState<string | null>(null);
  const [startOn, setStartOn] = useState<'provider' | null>(null);
  const [resourcesVisited] = useState(false);
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('theme') === 'dark');
  const [publicInterviewId, setPublicInterviewId] = useState<string | null>(null);
  const uid = session?.user.id;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const interviewId = params.get('interview');
    if (interviewId) setPublicInterviewId(interviewId);
  }, []);

  useEffect(() => {
    if (darkMode) { document.documentElement.setAttribute('data-theme', 'dark'); localStorage.setItem('theme', 'dark'); } 
    else { document.documentElement.removeAttribute('data-theme'); localStorage.setItem('theme', 'light'); }
  }, [darkMode]);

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
    
    const { data: members } = await supabase.from('conversation_members').select('conversation_id').eq('user_id', uid);
    if (members && members.length > 0) {
      const cids = members.map(m => m.conversation_id);
      const { count: msgCount } = await supabase.from('messages')
        .select('id', { count: 'exact', head: true })
        .in('conversation_id', cids)
        .neq('sender_id', uid)
        .is('read_at', null);
      setMsgUnread(msgCount ?? 0);
    } else {
      setMsgUnread(0);
    }
  }, [uid]);

  useEffect(() => {
    if (!uid) { setRoles([]); setUnread(0); setMsgUnread(0); return; }
    void supabase.from('user_roles').select('role').eq('user_id', uid).then(({ data }) => setRoles((data ?? []).map(r => r.role as string)));
    void refreshUnread();
    
    const ch = supabase.channel(`notif-${uid}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${uid}` }, () => void refreshUnread())
      .subscribe();
      
    void supabase.rpc('komya_mark_delivered');
    
    const inbox = supabase.channel(`inbox-${uid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, payload => { 
        if ((payload.new as { sender_id?: string }).sender_id !== uid) void refreshUnread(); 
      })
      .subscribe();
      
    return () => { void supabase.removeChannel(ch); void supabase.removeChannel(inbox); };
  }, [uid, refreshUnread]);

  const clearResource = useCallback(() => { setResourceId(null); setStartOn(null); }, []);
  const openResource = useCallback((id: string) => { setResourceId(id); setTab('resources'); }, []);

  async function deleteAccount() {
    if (!window.confirm('Supprimer définitivement ton compte KOMYA ? Tes publications, commentaires et participations seront perdus. Cette action est irréversible.')) return;
    if (!window.confirm('Dernière confirmation : tu ne pourras plus te connecter avec cet e-mail. Supprimer ?')) return;
    const m = await callFn('delete-account', {});
    if (m) { window.alert('Suppression impossible pour le moment : ' + m); return; }
    await supabase.auth.signOut();
  }

  if (publicInterviewId) {
    return <PublicInterview id={publicInterviewId} onJoin={() => { window.location.href = '/'; }} />;
  }

  if (!ready) return <main className="auth"><p>Chargement…</p></main>;
  if (!session || recovery || !uid) return <AuthScreen recovery={recovery} onDone={() => setRecovery(false)} />;

  const staff = roles.length > 0;
  return (
    <>
      <header>
        <img src={logoFull} alt="KOMYA" className="logo" />
        <nav>
          <button className="secondary" aria-label="Messages" onClick={() => setTab('messages')} style={{ position: 'relative' }}>
            💬
            {msgUnread > 0 && <span style={{ position: 'absolute', top: -5, right: -5, background: '#e74c3c', color: 'white', borderRadius: '50%', padding: '2px 6px', fontSize: 10, fontWeight: 'bold' }}>{msgUnread}</span>}
          </button>
          <button className="secondary" aria-label="Notifications" onClick={() => setTab('notifications')}>🔔{unread > 0 ? ` ${unread}` : ''}</button>
          <button className="secondary" aria-label="Mode sombre" onClick={() => setDarkMode(!darkMode)}>{darkMode ? '☀️' : '🌙'}</button>
          {staff && <button className="secondary" aria-label="Administration" onClick={() => setTab('admin')}>⚙️</button>}
          <button className="secondary" aria-label="Profil" onClick={() => setTab('profile')}>👤</button>
        </nav>
      </header>
      <main className="main">
        <InstallPrompt />
        {tab === 'home' && (
          <>
            <Onboarding userId={uid} resourcesVisited={resourcesVisited} go={(t) => setTab(t as Tab)} />
            <Feed userId={uid} staff={staff} />
          </>
        )}
        {tab === 'network' && <Reseau userId={uid} onOpenResource={openResource} />}
        {tab === 'publier' && (
          <>
            <h2>Publier</h2>
            <PostComposer userId={uid} networkId={null} onPosted={() => { setTab('home'); }} />
            <p><small>Ta publication apparaîtra sur l'accueil. Pour publier dans un réseau, ouvre d'abord ce réseau.</small></p>
          </>
        )}
        {tab === 'challenges' && <Challenges userId={uid} />}
        {tab === 'resources' && <div><Resources userId={uid} initialResource={resourceId} startOn={startOn} onClearInitial={clearResource} /></div>}
        {tab === 'messages' && <Messages userId={uid} onRead={() => void refreshUnread()} />}
        {tab === 'notifications' && <Notifications userId={uid} onChange={() => void refreshUnread()} />}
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
