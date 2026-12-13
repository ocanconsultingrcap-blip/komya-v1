===== FICHIER : src/components/Lives.tsx =====
```tsx
import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';

type Live = { id: string; title: string; description: string; status: string; host_id: string; created_at: string; profiles: { display_name: string } | null };
type Msg = { id: string; body: string; created_at: string; author_id: string; profiles: { display_name: string } | null };

export default function Lives({ userId }: { userId: string }) {
  const [lives, setLives] = useState<Live[]>([]);
  const [actif, setActif] = useState<Live | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState('');
  const [titre, setTitre] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from('lives')
      .select('id,title,description,status,host_id,created_at,profiles(display_name)')
      .order('status').order('created_at', { ascending: false }).limit(30);
    if (err) setError(frError(err)); else setLives((data ?? []) as unknown as Live[]);
  }, []);
  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!actif) return;
    setMsgs([]); setError('');
    void supabase.from('live_messages').select('id,body,created_at,author_id,profiles(display_name)')
      .eq('live_id', actif.id).order('created_at', { ascending: false }).limit(100)
      .then(({ data, error: err }) => { if (!err) setMsgs(((data ?? []) as unknown as Msg[]).reverse()); });
    const ch = supabase.channel(`live-${actif.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'live_messages', filter: `live_id=eq.${actif.id}` }, payload => {
        setMsgs(m => [...m, payload.new as unknown as Msg]);
      })
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [actif]);

  async function ouvrir() {
    setError(''); setTitre('');
    const { data, error: err } = await supabase.from('lives')
      .insert({ host_id: userId, title: titre.trim() })
      .select('id,title,description,status,host_id,created_at,profiles(display_name)').single();
    if (err || !data) setError(frError(err)); else { setTitre(''); setActif(data as unknown as Live); void load(); }
  }
  async function envoyer(e: FormEvent) {
    e.preventDefault(); setError('');
    const { error: err } = await supabase.from('live_messages').insert({ live_id: actif!.id, author_id: userId, body: draft.trim() });
    if (err) setError(frError(err)); else setDraft('');
  }
  async function terminer() {
    const { error: err } = await supabase.from('lives').update({ status: 'ended', ended_at: new Date().toISOString() }).eq('id', actif!.id);
    if (err) setError(frError(err)); else { setActif(null); void load(); }
  }

  if (actif) {
    const hote = actif.host_id === userId;
    return (
      <div className="card">
        <p><small className="cat">🔴 EN DIRECT</small></p>
        <b>{actif.title}</b> <small>animé par {actif.profiles?.display_name ?? 'un membre'}</small>
        {error && <p className="error" role="alert">{error}</p>}
        <div style={{ maxHeight: 300, overflowY: 'auto', margin: '8px 0' }}>
          {msgs.map(m => <p key={m.id}><b>{m.profiles?.display_name ?? 'Membre'}</b> : {m.body}</p>)}
          {msgs.length === 0 && <small>Le salon est ouvert : envoie le premier message, tout le monde le voit instantanément.</small>}
        </div>
        <form onSubmit={e => void envoyer(e)}>
          <input aria-label="Message" placeholder="Ton message…" maxLength={1000} value={draft} onChange={e => setDraft(e.target.value)} />
          <button disabled={!draft.trim()}>Envoyer</button>
        </form>
        {hote && <button className="secondary" onClick={() => void terminer()}>Terminer le direct</button>}
        {!hote && <button className="secondary" onClick={() => setActif(null)}>Quitter</button>}
      </div>
    );
  }
  const enDirect = lives.filter(l => l.status === 'live');
  return (
    <div className="card">
      <b>🔴 Directs</b>
      <p><small>Sessions en direct : pose tes questions et reçois des réponses en temps réel. Ça marche même avec une connexion faible.</small></p>
      {error && <p className="error" role="alert">{error}</p>}
      {enDirect.map(l => (
        <p key={l.id}><b>{l.title}</b> <small>par {l.profiles?.display_name ?? 'un membre'}</small> <button onClick={() => setActif(l)}>Rejoindre</button></p>
      ))}
      {enDirect.length === 0 && <small>Aucun direct en cours pour le moment.</small>}
      <details>
        <summary><small>Lancer un direct</small></summary>
        <input aria-label="Titre du direct" placeholder="Titre du direct (ex : Bien fixer ses prix)" minLength={3} maxLength={120} value={titre} onChange={e => setTitre(e.target.value)} />
        <button disabled={titre.trim().length < 3} onClick={() => void ouvrir()}>Ouvrir mon direct</button>
      </details>
    </div>
  );
}
```


===== FICHIER : src/components/Legal.tsx =====
```tsx
export default function Legal() {
  return (
    <>
      <button className="secondary" onClick={() => history.back()}>← Retour</button>
      <h2>Politique de confidentialité</h2>
      <div className="card">
        <p><small>Dernière mise à jour : décembre 2026</small></p>
        <p><b>1. Qui est responsable ?</b><br />KOMYA est une plateforme communautaire pour entrepreneurs africains, opérée par OCAN Consulting, fondateur et opérateur initial. Contact : ocanconsultingrcap@gmail.com</p>
        <p><b>2. Données collectées</b><br />À l'inscription : ton nom, ton adresse e-mail, et les informations de profil que tu choisis de compléter (pays, ville, secteur, entreprise, présentation, photo). Les contenus que tu publies (publications, commentaires, réactions, statuts, messages, avis) sont également stockés.</p>
        <p><b>3. Utilisation des données</b><br />Tes données servent uniquement au fonctionnement de la communauté : afficher ton profil, tes contributions, t'envoyer des notifications internes, et modérer les contenus. Nous ne vendons pas tes données et nous ne les revendons à aucun tiers.</p>
        <p><b>4. Visibilité de tes contenus</b><br />Tes publications sur l'accueil et dans les réseaux publics sont visibles par tous les membres connectés. Les contenus des réseaux privés ne sont visibles que par leurs membres. Tes messages privés ne sont visibles que par leurs destinataires.</p>
        <p><b>5. Hébergement</b><br />Les données sont hébergées par Supabase (base de données et authentification) et Netlify (application). Elles peuvent être stockées en dehors de ton pays.</p>
        <p><b>6. Tes droits</b><br />Tu peux consulter et modifier tes informations à tout moment depuis ton profil, exporter tes contenus, ou supprimer définitivement ton compte (bouton « Supprimer mon compte » dans ton profil). La suppression entraîne la perte de tes contenus et est irréversible.</p>
        <p><b>7. Cookies et stockage local</b><br />L'application utilise le stockage local de ton navigateur pour ta session et son fonctionnement hors ligne. Aucun cookie publicitaire.</p>
        <p><b>8. Mineurs</b><br />KOMYA s'adresse aux entrepreneurs et professionnels. L'usage par des mineurs n'est pas prévu.</p>
      </div>
      <h2>Conditions générales d'utilisation</h2>
      <div className="card">
        <p><b>1. Objet</b><br />KOMYA permet aux entrepreneurs d'apprendre, d'échanger, de relever des défis et de progresser ensemble. L'accès est gratuit dans la version actuelle.</p>
        <p><b>2. Ton engagement de membre</b><br />En utilisant KOMYA, tu t'engages à : publier des contenus véridiques et respectueux ; ne pas harceler, insulter ou discriminer ; ne pas publier de contenus illégaux, trompeurs, haineux ou obscènes ; ne pas usurper l'identité d'autrui ; ne pas faire de spam ni de publicité massive ; respecter la confidentialité des réseaux privés.</p>
        <p><b>3. Ressources et prestataires</b><br />Les ressources et services publiés par les membres sont sous leur responsabilité. KOMYA ne garantit ni leur qualité ni leur conformité. Les avis ne sont publiés que par des membres ayant réellement accédé à une ressource.</p>
        <p><b>4. Modération</b><br />L'équipe KOMYA peut modérer, suspendre ou supprimer tout contenu contrevenant aux présentes règles, et suspendre un compte en cas de violation répétée. Tu peux signaler tout contenu via le bouton de signalement.</p>
        <p><b>5. Limitation de responsabilité</b><br />KOMYA fournit un espace d'échange. Les conseils et expériences partagés par les membres n'engagent ni KOMYA ni OCAN Consulting. Chaque entrepreneur reste seul responsable de ses décisions d'affaires.</p>
        <p><b>6. Évolution des conditions</b><br />Ces conditions peuvent évoluer. Les modifications importantes seront annoncées dans l'application. Poursuivre l'usage vaut acceptation.</p>
        <p><b>7. Droit applicable</b><br />Les présentes conditions sont régies par le droit applicable au siège de l'opérateur. Tout litige sera traité en priorité par voie amiable.</p>
      </div>
    </>
  );
}
```


===== FICHIER : src/components/Feed.tsx =====
```tsx
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';
import { callFn } from '../lib/functions';
import PostCard from './PostCard';
import Lives from './Lives';
import type { Post } from './PostCard';

const PAGE = 20;

export default function Feed({ userId, staff = false }: { userId: string; staff?: boolean }) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [more, setMore] = useState(true);

  const load = useCallback(async (offset: number) => {
    setLoading(true);
    const { data, error: err } = await supabase.from('posts')
      .select('id,body,created_at,author_id,category,pinned,profiles!posts_author_id_fkey(display_name,avatar_url)')
      .is('deleted_at', null).is('network_id', null).order('pinned', { ascending: false }).order('created_at', { ascending: false }).range(offset, offset + PAGE - 1);
    setLoading(false);
    if (err) { setError(frError(err)); return; }
    const rows = (data ?? []) as unknown as Post[];
    setPosts(prev => (offset === 0 ? rows : [...prev, ...rows]));
    setMore(rows.length === PAGE);
  }, []);
  useEffect(() => { void load(0); }, [load]);

  async function remove(id: string) {
    const msg = await callFn('delete-post', { post_id: id });
    if (msg) setError(msg); else setPosts(p => p.filter(x => x.id !== id));
  }

  return (
    <>
      <section className="hero">
        <small>VOTRE ESPACE ENTREPRENEURIAL</small>
        <h1>Les bonnes connexions font avancer les projets.</h1>
      </section>
      <Lives userId={userId} />
      {error && <p className="error" role="alert">{error}</p>}
      {posts.map(p => <PostCard key={p.id} post={p} userId={userId} canModerate={staff} onDelete={id => void remove(id)} />)}
      {!loading && posts.length === 0 && !error && <p>Aucune publication pour le moment. Appuie sur ➕ Publier pour lancer la conversation.</p>}
      {loading && <p>Chargement…</p>}
      {more && !loading && posts.length > 0 && <button className="secondary" onClick={() => void load(posts.length)}>Voir plus</button>}
    </>
  );
}
```


===== FICHIER : src/components/PostCard.tsx =====
```tsx
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';
import ReportButton from './ReportButton';
import Attachments from './Attachments';
import Avatar from './Avatar';

export type Post = { id: string; category?: string; body: string; created_at: string; author_id: string; pinned?: boolean; profiles: { display_name: string; avatar_url?: string | null } | null };
type Comment = { id: string; body: string; created_at: string; author_id: string; profiles: { display_name: string } | null };
type Reaction = { user_id: string; reaction: string };
const REACTIONS: [string, string][] = [['like', '❤️ J’aime'], ['bravo', '👏 Bravo'], ['idea', '💡 Inspirant'], ['support', '🤝 Soutien']];

export default function PostCard({ post, userId, onDelete, canModerate = false }: { post: Post; userId: string; onDelete: (id: string) => void; canModerate?: boolean }) {
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [draft, setDraft] = useState('');
  const [pinned, setPinned] = useState(!!post.pinned);
  const [error, setError] = useState('');

  async function loadReactions() {
    const { data, error: err } = await supabase.from('reactions').select('user_id,reaction').eq('post_id', post.id);
    if (err) setError(frError(err)); else setReactions((data ?? []) as Reaction[]);
  }
  async function loadComments() {
    const { data, error: err } = await supabase.from('comments').select('id,body,created_at,author_id,profiles(display_name)')
      .eq('post_id', post.id).is('deleted_at', null).order('created_at').limit(100);
    if (err) setError(frError(err)); else setComments((data ?? []) as unknown as Comment[]);
  }
  useEffect(() => { void loadReactions(); }, [post.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function react(kind: string) {
    setError('');
    const mine = reactions.find(r => r.user_id === userId);
    if (mine) {
      const { error: err } = await supabase.from('reactions').delete().eq('post_id', post.id).eq('user_id', userId);
      if (err) { setError(frError(err)); return; }
    }
    if (!mine || mine.reaction !== kind) {
      const { error: err } = await supabase.from('reactions').insert({ post_id: post.id, user_id: userId, reaction: kind });
      if (err) { setError(frError(err)); }
    }
    void loadReactions();
  }

  async function togglePin() {
    setError('');
    const next = !pinned;
    setPinned(next);
    const { error: err } = await supabase.rpc('komya_toggle_pin', { p_pid: post.id });
    if (err) { setPinned(!next); setError(frError(err)); }
  }

  async function addComment(e: FormEvent) {
    e.preventDefault();
    const { error: err } = await supabase.from('comments').insert({ post_id: post.id, author_id: userId, body: draft.trim() });
    if (err) setError(frError(err)); else { setDraft(''); void loadComments(); }
  }
  async function removeComment(id: string) {
    const { error: err } = await supabase.from('comments').update({ deleted_at: new Date().toISOString() }).eq('id', id);
    if (err) setError(frError(err)); else setComments(c => (c ?? []).filter(x => x.id !== id));
  }

  const mine = reactions.find(r => r.user_id === userId)?.reaction;
  return (
    <article className="card">
      <p style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}><Avatar name={post.profiles?.display_name ?? 'M'} url={post.profiles?.avatar_url} size={36} /><b>{post.profiles?.display_name ?? 'Membre KOMYA'}</b>{pinned && <small>📌 épinglé</small>}</p> {post.category && <small>{post.category}</small>}
      <p style={{ whiteSpace: 'pre-wrap' }}>{post.body}</p>
      <Attachments postId={post.id} />
      <small>{new Date(post.created_at).toLocaleString('fr-FR')}</small>
      <div className="row">
        {REACTIONS.map(([k, label]) => (
          <button key={k} className={mine === k ? '' : 'secondary'} onClick={() => void react(k)}>
            {label} {reactions.filter(r => r.reaction === k).length || ''}
          </button>
        ))}
        <button className="secondary" onClick={() => (comments ? setComments(null) : void loadComments())}>Commentaires</button>
        {canModerate && <button className="secondary" onClick={() => void togglePin()}>{pinned ? 'Désépingler' : '📌 Épingler'}</button>}
        {(post.author_id === userId || canModerate)
          ? <button className="secondary" onClick={() => onDelete(post.id)}>Supprimer</button>
          : <ReportButton userId={userId} targetType="post" targetId={post.id} />}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {comments && (
        <div className="comments">
          {comments.length === 0 && <small>Aucun commentaire.</small>}
          {comments.map(c => (
            <p key={c.id}>
              <b>{c.profiles?.display_name ?? 'Membre KOMYA'}</b> : {c.body}{' '}
              {c.author_id === userId
                ? <button className="secondary" onClick={() => void removeComment(c.id)}>Supprimer</button>
                : <ReportButton userId={userId} targetType="comment" targetId={c.id} />}
            </p>
          ))}
          <form onSubmit={e => void addComment(e)}>
            <input aria-label="Votre commentaire" placeholder="Votre commentaire" maxLength={2000} value={draft} onChange={e => setDraft(e.target.value)} />
            <button disabled={!draft.trim()}>Commenter</button>
          </form>
        </div>
      )}
    </article>
  );
}
```


===== FICHIER : src/components/NetworkView.tsx =====
```tsx
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';
import { callFn } from '../lib/functions';
import type { Network } from './Networks';
import PostCard from './PostCard';
import type { Post } from './PostCard';
import PostComposer from './PostComposer';

type Member = { user_id: string; role: string; status: string; profiles: { display_name: string } | null };
type Found = { id: string; display_name: string };

export default function NetworkView({ network, userId, myRole, onBack }: { network: Network; userId: string; myRole: string | null; onBack: () => void }) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [search, setSearch] = useState('');
  const [found, setFound] = useState<Found[]>([]);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const manager = myRole === 'owner' || myRole === 'moderator';

  const load = useCallback(async () => {
    const [p, m] = await Promise.all([
      supabase.from('posts').select('id,body,created_at,author_id,category,pinned,profiles!posts_author_id_fkey(display_name,avatar_url)').eq('network_id', network.id).is('deleted_at', null).order('pinned', { ascending: false }).order('created_at', { ascending: false }).limit(50),
      supabase.from('network_members').select('user_id,role,status,profiles(display_name)').eq('network_id', network.id).in('status', ['active', 'pending']),
    ]);
    const err = p.error ?? m.error;
    if (err) { setError(frError(err)); return; }
    setPosts((p.data ?? []) as unknown as Post[]);
    setMembers((m.data ?? []) as unknown as Member[]);
  }, [network.id]);
  useEffect(() => { void load(); }, [load]);

  async function removePost(id: string) {
    const m = await callFn('delete-post', { post_id: id });
    if (m) setError(m); else void load();
  }
  async function deleteNetwork() {
    if (!window.confirm('Supprimer définitivement ce réseau ? Toutes ses publications seront perdues. Cette action est irréversible.')) return;
    const { error: err } = await supabase.rpc('komya_delete_network', { p_nid: network.id });
    if (err) setError(frError(err)); else onBack();
  }
  async function decide(uid: string, status: 'active' | 'rejected' | 'removed') {
    const { error: err } = await supabase.from('network_members').update({ status }).eq('network_id', network.id).eq('user_id', uid);
    if (err) setError(frError(err)); else void load();
  }
  async function leave() {
    const { error: err } = await supabase.rpc('komya_leave_network', { nid: network.id });
    if (err) setError(frError(err)); else onBack();
  }
  async function find() {
    const term = search.trim().replace(/[%_]/g, '');
    if (!term) return;
    const { data, error: err } = await supabase.from('profiles').select('id,display_name').ilike('display_name', `%${term}%`).neq('id', userId).limit(8);
    if (err) setError(frError(err)); else setFound((data ?? []) as Found[]);
  }
  async function invite(uid: string) {
    const { error: err } = await supabase.rpc('komya_invite_to_network', { nid: network.id, uid });
    if (err) setError(frError(err)); else setMsg('Invitation envoyée.');
  }

  const pending = members.filter(m => m.status === 'pending');
  const active = members.filter(m => m.status === 'active');
  return (
    <>
      <button className="secondary" onClick={onBack}>← Réseaux</button>
      <h2>{network.name}</h2>
      <p><small className="cat">{network.visibility === 'private' ? 'Réseau privé : seuls les membres voient les contenus' : 'Réseau public : tout le monde peut lire, les membres publient'}</small></p>
      <p>{network.description}</p>
      {error && <p className="error" role="alert">{error}</p>}
      {msg && <p role="status">{msg}</p>}
      {myRole ? <PostComposer userId={userId} networkId={network.id} onPosted={() => void load()} /> : <p><small>Rejoins ce réseau pour publier et réagir.</small></p>}
      {posts.length === 0 && <p>Aucune publication dans ce réseau pour le moment.</p>}
      {posts.map(p => <PostCard key={p.id} post={p} userId={userId} canModerate={manager} onDelete={id => void removePost(id)} />)}
      <div className="card">
        <b>Membres ({active.length})</b>
        {active.map(m => (
          <p key={m.user_id}>{m.profiles?.display_name ?? 'Membre'} <small>{m.role === 'owner' ? 'Responsable' : m.role === 'moderator' ? 'Modérateur' : 'Membre'}</small>{' '}
            {manager && m.role === 'member' && m.user_id !== userId && <button className="secondary" onClick={() => void decide(m.user_id, 'removed')}>Retirer</button>}
          </p>
        ))}
      </div>
      {manager && (
        <>
          {pending.length > 0 && (
            <div className="card">
              <b>Demandes en attente</b>
              {pending.map(m => (
                <p key={m.user_id}>{m.profiles?.display_name ?? 'Membre'}{' '}
                  <button onClick={() => void decide(m.user_id, 'active')}>Accepter</button>{' '}
                  <button className="secondary" onClick={() => void decide(m.user_id, 'rejected')}>Refuser</button>
                </p>
              ))}
            </div>
          )}
          <div className="card">
            <b>Inviter un membre</b>
            <input aria-label="Nom du membre" placeholder="Nom du membre" value={search} onChange={e => setSearch(e.target.value)} />
            <button className="secondary" onClick={() => void find()}>Rechercher</button>
            {found.map(f => <p key={f.id}>{f.display_name} <button onClick={() => void invite(f.id)}>Inviter</button></p>)}
          </div>
        </>
      )}
      {myRole && myRole !== 'owner' && <button className="secondary" onClick={() => void leave()}>Quitter le réseau</button>}
      {myRole === 'owner' && <button className="secondary" onClick={() => void deleteNetwork()}>Supprimer le réseau</button>}
    </>
  );
}
```


===== FICHIER : supabase/migrations/0007_komya_social_admin.sql =====
```sql
-- 0007 : épinglage des publications, suppression de réseau
alter table public.posts add column if not exists pinned boolean not null default false;
create index if not exists komya_posts_pinned_idx on public.posts(pinned desc, created_at desc) where deleted_at is null;

-- Épingler / désépingler : responsable ou modérateur du réseau, ou équipe KOMYA
create or replace function public.komya_toggle_pin(p_pid uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_nid uuid;
  v_ok boolean := false;
begin
  if v_uid is null then raise exception 'Connexion requise'; end if;
  select network_id into v_nid from public.posts where id = p_pid;
  if v_nid is not null then
    perform 1 from public.network_members
      where network_id = v_nid and user_id = v_uid and status = 'active'
        and role in ('owner','moderator');
    v_ok := found;
  end if;
  if not v_ok then
    perform 1 from public.user_roles where user_id = v_uid and role in ('admin','moderator');
    v_ok := found;
  end if;
  if not v_ok then raise exception 'Non autorisé à épingler cette publication'; end if;
  update public.posts set pinned = not pinned where id = p_pid;
end $$;

-- Supprimer un réseau : responsable uniquement ; supprime publications et membres
create or replace function public.komya_delete_network(p_nid uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Connexion requise'; end if;
  perform 1 from public.network_members
    where network_id = p_nid and user_id = v_uid and role = 'owner' and status = 'active';
  if not found then raise exception 'Seul le responsable du réseau peut le supprimer'; end if;
  begin
    delete from public.post_attachments where post_id in (select id from public.posts where network_id = p_nid);
  exception when undefined_table then null;
  end;
  begin
    delete from public.attachments where post_id in (select id from public.posts where network_id = p_nid);
  exception when undefined_table then null;
  end;
  delete from public.comments where post_id in (select id from public.posts where network_id = p_nid);
  delete from public.reactions where post_id in (select id from public.posts where network_id = p_nid);
  delete from public.posts where network_id = p_nid;
  delete from public.network_members where network_id = p_nid;
  delete from public.networks where id = p_nid;
end $$;
```


===== FICHIER : supabase/migrations/0008_komya_statuses.sql =====
```sql
-- 0008 : statuts éphémères (24 h, 5 actifs maximum par membre) — table conservée, interface retirée en v1.3
create table if not exists public.statuses(
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check(char_length(body) between 1 and 500),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
alter table public.statuses enable row level security;

drop policy if exists komya_statuses_read on public.statuses;
create policy komya_statuses_read on public.statuses for select to authenticated using(expires_at > now());

drop policy if exists komya_statuses_insert on public.statuses;
create policy komya_statuses_insert on public.statuses for insert to authenticated with check(
  author_id = auth.uid()
  and expires_at > now()
  and (select count(*) from public.statuses s where s.author_id = auth.uid() and s.expires_at > now()) < 5
);

drop policy if exists komya_statuses_delete on public.statuses;
create policy komya_statuses_delete on public.statuses for delete to authenticated using(author_id = auth.uid());

create index if not exists komya_statuses_expires_idx on public.statuses(expires_at);
```


===== FICHIER : supabase/migrations/0009_komya_cleanup_resources.sql =====
```sql
-- 0009 : nettoyage du catalogue — ne garder que Trakki et SikaBoss
do $$ begin
  delete from public.resource_reviews where resource_id in (
    select id from public.resources where lower(title) not like '%trakki%' and lower(title) not like '%sikaboss%');
exception when undefined_table then null; end $$;
do $$ begin
  delete from public.resource_access where resource_id in (
    select id from public.resources where lower(title) not like '%trakki%' and lower(title) not like '%sikaboss%');
exception when undefined_table then null; end $$;
do $$ begin
  delete from public.resources where lower(title) not like '%trakki%' and lower(title) not like '%sikaboss%';
end $$;
```


===== FICHIER : supabase/migrations/0010_komya_lives.sql =====
```sql
-- 0010 : Directs KOMYA (salons en temps réel, sans vidéo — adapté aux connexions faibles)
create table if not exists public.lives(
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check(char_length(title) between 3 and 120),
  description text not null default '',
  status text not null default 'live' check(status in ('live','ended')),
  created_at timestamptz not null default now(),
  ended_at timestamptz
);
create table if not exists public.live_messages(
  id uuid primary key default gen_random_uuid(),
  live_id uuid not null references public.lives(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check(char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
alter table public.lives enable row level security;
alter table public.live_messages enable row level security;

drop policy if exists komya_lives_read on public.lives;
create policy komya_lives_read on public.lives for select to authenticated using(true);
drop policy if exists komya_lives_insert on public.lives;
create policy komya_lives_insert on public.lives for insert to authenticated with check(host_id = auth.uid());
drop policy if exists komya_lives_update on public.lives;
create policy komya_lives_update on public.lives for update to authenticated using(host_id = auth.uid()) with check(host_id = auth.uid());
drop policy if exists komya_lives_delete on public.lives;
create policy komya_lives_delete on public.lives for delete to authenticated using(host_id = auth.uid() or public.komya_is_staff());

drop policy if exists komya_live_messages_read on public.live_messages;
create policy komya_live_messages_read on public.live_messages for select to authenticated using(true);
drop policy if exists komya_live_messages_insert on public.live_messages;
create policy komya_live_messages_insert on public.live_messages for insert to authenticated with check(
  author_id = auth.uid() and exists(select 1 from public.lives l where l.id = live_id and l.status = 'live')
);

create index if not exists komya_live_messages_live_idx on public.live_messages(live_id, created_at);
create index if not exists komya_lives_status_idx on public.lives(status, created_at desc);

-- Temps réel : autoriser la diffusion des messages de direct
do $$ begin
  alter publication supabase_realtime add table public.live_messages;
exception when duplicate_object then null;
  when undefined_object then null;
end $$;
```


===== FICHIER : supabase/functions/delete-account/index.ts =====
```ts
// Edge Function : supprime définitivement le compte de l'appelant (auth + données en cascade).
// Déjà déployée par l'administrateur. Nom : delete-account
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return new Response(JSON.stringify({ error: 'Méthode non autorisée' }), { status: 405, headers: { ...CORS, 'Content-Type': 'application/json' } });
  try {
    const authHeader = req.headers.get('Authorization') ?? '';
    const token = authHeader.replace(/^Bearer\s+/i, '');
    if (!token) return new Response(JSON.stringify({ error: 'Connexion requise' }), { status: 401, headers: { ...CORS, 'Content-Type': 'application/json' } });

    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    const { data: userData, error: userErr } = await admin.auth.getUser(token);
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ error: 'Session invalide' }), { status: 401, headers: { ...CORS, 'Content-Type': 'application/json' } });
    }
    const uid = userData.user.id;

    const { error: delErr } = await admin.auth.admin.deleteUser(uid);
    if (delErr) {
      return new Response(JSON.stringify({ error: delErr.message }), { status: 400, headers: { ...CORS, 'Content-Type': 'application/json' } });
    }
    return new Response(JSON.stringify({ ok: true }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), { status: 500, headers: { ...CORS, 'Content-Type': 'application/json' } });
  }
});
```

===== FICHIER : src/App.tsx =====
```tsx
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
const TABS: [Tab, string, string][] = [['home', '🏠', 'Accueil'], ['network', '👥', 'Réseau'], ['publier', '➕', 'Publier'], ['challenges', '🎯', 'Défis'], ['resources', '📚', 'Ressources']];

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [tab, setTab] = useState<Tab>('home');
  const [roles, setRoles] = useState<string[]>([]);
  const [unread, setUnread] = useState(0);
  const [resourceId, setResourceId] = useState<string | null>(null);
  const [startOn, setStartOn] = useState<'provider' | null>(null);
  const [resourcesVisited, setResourcesVisited] = useState(false);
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

  const clearResource = useCallback(() => { setResourceId(null); setStartOn(null); }, []);
  const openResource = useCallback((id: string) => { setResourceId(id); setTab('resources'); }, []);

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
        {tab === 'messages' && <Messages userId={uid} />}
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
```

===== FICHIER : src/components/Onboarding.tsx =====
```tsx
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

const DISMISS_KEY = 'komya_onboarding_dismissed';

export default function Onboarding({ userId, resourcesVisited, go }: { userId: string; resourcesVisited: boolean; go: (tab: 'profile' | 'publier' | 'challenges' | 'resources') => void }) {
  const [loaded, setLoaded] = useState(false);
  const [profileDone, setProfileDone] = useState(false);
  const [postDone, setPostDone] = useState(false);
  const [challengeDone, setChallengeDone] = useState(false);
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(DISMISS_KEY) === '1');

  useEffect(() => {
    let ok = true;
    (async () => {
      const [p, posts, parts] = await Promise.all([
        supabase.from('profiles').select('country,city,sector').eq('id', userId).maybeSingle(),
        supabase.from('posts').select('id', { count: 'exact', head: true }).eq('author_id', userId).is('deleted_at', null),
        supabase.from('challenge_participants').select('id', { count: 'exact', head: true }).eq('user_id', userId),
      ]);
      if (!ok) return;
      const pr = (p.data ?? {}) as Record<string, unknown>;
      setProfileDone(Boolean(pr.country && pr.city && pr.sector));
      setPostDone((posts.count ?? 0) > 0);
      setChallengeDone((parts.count ?? 0) > 0);
      setLoaded(true);
    })();
    return () => { ok = false; };
  }, [userId, resourcesVisited]);

  if (!loaded || dismissed) return null;

  const steps: { done: boolean; label: string; hint: string; tab?: 'profile' | 'publier' | 'challenges' | 'resources' }[] = [
    { done: profileDone, label: 'Complète ton profil', hint: "Pays, ville et secteur d'activité : pour que la communauté te connaisse.", tab: 'profile' },
    { done: postDone, label: 'Publie ta première contribution', hint: "Une question, une expérience ou une réussite : commence les échanges.", tab: 'publier' },
    { done: challengeDone, label: 'Rejoins un défi', hint: "Un défi pratique, c'est le meilleur moyen de faire progresser ton activité.", tab: 'challenges' },
    { done: resourcesVisited, label: 'Consulte une ressource', hint: 'Des guides concrets pour gérer, vendre et organiser ton entreprise.', tab: 'resources' },
  ];

  const doneCount = steps.filter(s => s.done).length;
  if (doneCount === steps.length) return null;

  return (
    <div className="card">
      <b>🚀 Bienvenue sur KOMYA ({doneCount}/{steps.length})</b>
      <p><small>Ensemble, faisons progresser nos entreprises. Voici tes premiers pas :</small></p>
      {steps.map(s => (
        <div key={s.label} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', margin: '8px 0' }}>
          <span aria-hidden>{s.done ? '✅' : '⬜'}</span>
          <div style={{ flex: 1 }}>
            <b style={{ textDecoration: s.done ? 'line-through' : undefined }}>{s.label}</b>
            {!s.done && <p style={{ margin: '2px 0' }}><small>{s.hint}</small></p>}
          </div>
          {!s.done && s.tab && <button className="secondary" onClick={() => go(s.tab!)}>Y aller</button>}
        </div>
      ))}
      <button className="secondary" onClick={() => { localStorage.setItem(DISMISS_KEY, '1'); setDismissed(true); }}>Masquer cette liste</button>
    </div>
  );
}
```

===== FICHIER : src/components/InstallPrompt.tsx =====
```tsx
import { useEffect, useState } from 'react';

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

export default function InstallPrompt() {
  const [evt, setEvt] = useState<BIPEvent | null>(null);
  const [hidden, setHidden] = useState(false);
  const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);

  useEffect(() => {
    const h = (e: Event) => { e.preventDefault(); setEvt(e as BIPEvent); };
    window.addEventListener('beforeinstallprompt', h);
    return () => window.removeEventListener('beforeinstallprompt', h);
  }, []);

  if (standalone || hidden) return null;

  return (
    <div className="card">
      <b>📲 Installer KOMYA sur ton téléphone</b>
      <p><small>Pour ouvrir KOMYA comme une vraie application, depuis ton écran d'accueil.</small></p>
      {evt ? (
        <p><button onClick={() => void evt.prompt().then(() => setEvt(null))}>Installer l'application</button></p>
      ) : ios ? (
        <p><small>Sur iPhone : touchez le bouton Partager puis « Sur l'écran d'accueil ».</small></p>
      ) : (
        <p><small>Sur Android : ouvre le menu ⋮ de Chrome (en haut à droite) puis touchez « Installer l'application » ou « Ajouter à l'écran d'accueil ».</small></p>
      )}
      <button className="secondary" onClick={() => setHidden(true)}>Plus tard</button>
    </div>
  );
}
```

===== FICHIER : src/components/AuthScreen.tsx =====
```tsx
import type { FormEvent } from 'react';
import { useState } from 'react';
import { logoIcon } from '../logos';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';

type Mode = 'login' | 'signup' | 'forgot';

export default function AuthScreen({ recovery, onDone }: { recovery: boolean; onDone: () => void }) {
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(''); setMsg(''); setBusy(true);
    try {
      if (recovery) {
        if (password.length < 8) throw new Error('8 caractères minimum.');
        const { error: err } = await supabase.auth.updateUser({ password });
        if (err) throw err;
        setMsg('Mot de passe mis à jour.'); onDone();
      } else if (mode === 'forgot') {
        const { error: err } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
        if (err) throw err;
        setMsg('Si ce compte existe, un e-mail de réinitialisation a été envoyé.');
      } else if (mode === 'signup') {
        if (password.length < 8) throw new Error('Mot de passe : 8 caractères minimum.');
        const { data, error: err } = await supabase.auth.signUp({
          email, password,
          options: { data: { display_name: name.trim() || undefined }, emailRedirectTo: window.location.origin },
        });
        if (err) throw err;
        if (data.session) {
          setMsg('Bienvenue sur KOMYA ! Ton compte est prêt.');
        } else {
          setMsg('Compte créé. Vérifie ta boîte e-mail pour confirmer ton adresse.');
        }
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw err;
      }
    } catch (err) {
      setError(frError(err));
    } finally { setBusy(false); }
  }

  return (
    <main className="auth">
      <form className="card" onSubmit={e => void submit(e)}>
        <img src={logoIcon} alt="KOMYA" width={72} height={72} />
        <small>CONNECTER · PARTAGER · DÉVELOPPER</small>
        <h1>{recovery ? 'Nouveau mot de passe' : 'Bienvenue sur KOMYA'}</h1>
        {!recovery && mode === 'signup' && (
          <input aria-label="Ton nom" placeholder="Ton nom" required maxLength={80} value={name} onChange={e => setName(e.target.value)} />
        )}
        {!recovery && (
          <input aria-label="Adresse e-mail" placeholder="Adresse e-mail" type="email" required value={email} onChange={e => setEmail(e.target.value)} />
        )}
        {mode !== 'forgot' && (
          <input aria-label="Mot de passe" placeholder="Mot de passe (8 caractères minimum)" type="password" required value={password} onChange={e => setPassword(e.target.value)} />
        )}
        <button disabled={busy}>
          {recovery ? 'Enregistrer' : mode === 'login' ? 'Se connecter' : mode === 'signup' ? 'Créer mon compte' : 'Envoyer le lien'}
        </button>
        {!recovery && (
          <>
            {mode !== 'login' && <button type="button" className="secondary" onClick={() => setMode('login')}>J'ai déjà un compte</button>}
            {mode !== 'signup' && <button type="button" className="secondary" onClick={() => setMode('signup')}>Créer un compte</button>}
            {mode === 'login' && <button type="button" className="secondary" onClick={() => setMode('forgot')}>Mot de passe oublié</button>}
          </>
        )}
        {msg && <p role="status">{msg}</p>}
        {error && <p className="error" role="alert">{error}</p>}
      </form>
    </main>
  );
}
```

===== FICHIER : src/components/Notifications.tsx =====
```tsx
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';

type N = { id: string; title: string; body: string | null; kind: string; created_at: string; read_at: string | null };

const PICTOS: Record<string, string> = {
  comment: '💬', reply: '💬', reaction: '👍', like: '👍',
  challenge: '🎯', challenge_new: '🎯', challenge_completed: '🏁',
  announcement: '📢', pin: '📌', network: '👥', message: '✉️',
  live: '🔴', system: '📢',
};

export default function Notifications({ userId, onChange }: { userId: string; onChange: () => void }) {
  const [list, setList] = useState<N[]>([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from('notifications').select('id,title,body,kind,created_at,read_at')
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

  return (
    <>
      <h2>Notifications</h2>
      {error && <p className="error" role="alert">{error}</p>}
      {list.some(n => !n.read_at) && <button className="secondary" onClick={() => void markRead()}>Tout marquer comme lu</button>}
      {list.length === 0 && <p>Aucune notification.</p>}
      {list.map(n => (
        <div className="card" key={n.id} style={n.read_at ? { opacity: 0.6 } : undefined}>
          <b>{PICTOS[n.kind] ?? '🔔'} {n.title}</b>
          {n.body && <p>{n.body}</p>}
          <small>{new Date(n.created_at).toLocaleString('fr-FR')}</small>{' '}
          {!n.read_at && <button className="secondary" onClick={() => void markRead(n.id)}>Marquer comme lue</button>}
        </div>
      ))}
    </>
  );
}
```

===== FICHIER : src/lib/image.ts =====
```ts
export const MAX_FILE = 1572864; // 1,5 Mo
export const MAX_POST = 3000;
export const MAX_FILES = 4;
export const MAX_LINKS = 3;
const MIME: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', pdf: 'application/pdf', txt: 'text/plain', csv: 'text/csv',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' };
export const extOf = (n: string) => (n.split('.').pop() ?? '').toLowerCase();
export const mimeOf = (n: string) => MIME[extOf(n)];
export const prettySize = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(1).replace('.', ',')} Mo` : `${Math.max(1, Math.round(b / 1024))} Ko`);

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => { URL.revokeObjectURL(url); resolve(im); };
    im.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Cette image ne peut pas être lue. Utilise une photo JPG ou PNG.')); };
    im.src = url;
  });
}
const toBlob = (c: HTMLCanvasElement, q: number): Promise<Blob | null> => new Promise(r => c.toBlob(r, 'image/jpeg', q));

// Réduit automatiquement la photo (faible résolution) pour limiter le stockage.
export async function compressImage(file: File): Promise<File> {
  const img = await loadImage(file);
  let maxDim = 1280, q = 0.72;
  for (let i = 0; i < 5; i++) {
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale)), h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Cette image ne peut pas être traitée sur ton appareil.');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); ctx.drawImage(img, 0, 0, w, h);
    const blob = await toBlob(canvas, q);
    if (blob && blob.size <= MAX_FILE) return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
    maxDim = Math.round(maxDim * 0.75); q = Math.max(0.4, q - 0.1);
  }
  throw new Error('Cette image est trop lourde même après réduction. Choisis-en une autre.');
}

// Photo de profil : carré recadré au centre, 512 px, léger.
export async function compressAvatar(file: File): Promise<File> {
  const img = await loadImage(file);
  const side = Math.min(img.naturalWidth, img.naturalHeight);
  const sx = Math.round((img.naturalWidth - side) / 2), sy = Math.round((img.naturalHeight - side) / 2);
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Cette image ne peut pas être traitée sur ton appareil.');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 512, 512); ctx.drawImage(img, sx, sy, side, side, 0, 0, 512, 512);
  const blob = await toBlob(canvas, 0.8);
  if (!blob) throw new Error('Cette image ne peut pas être traitée sur ton appareil.');
  return new File([blob], 'avatar.jpg', { type: 'image/jpeg' });
}

export const compressSquare = compressAvatar;
```


===== FICHIER : src/components/InstallPrompt.tsx =====
import { useEffect, useState } from 'react';

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

export default function InstallPrompt() {
  const [evt, setEvt] = useState<BIPEvent | null>(null);
  const [hidden, setHidden] = useState(false);
  const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);

  useEffect(() => {
    const h = (e: Event) => { e.preventDefault(); setEvt(e as BIPEvent); };
    window.addEventListener('beforeinstallprompt', h);
    return () => window.removeEventListener('beforeinstallprompt', h);
  }, []);

  if (standalone || hidden) return null;

  if (!evt && !ios) return null;

  return (
    <div className="card" style={{ border: '1px solid #10b981', backgroundColor: '#f0fdf4', marginBottom: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <b>📲 Installer KOMYA</b>
          <p style={{ margin: '4px 0 0', fontSize: '0.85em', color: '#666' }}>
            {evt ? "Ajoute l'application à ton écran d'accueil." : "Appuie sur Partager ↗️ puis « Sur l'écran d'accueil »."}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          {evt && (
            <button onClick={() => void evt.prompt().then(() => setEvt(null))} style={{ padding: '8px 12px', background: '#10b981', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}>
              Installer
            </button>
          )}
          <button className="secondary" onClick={() => setHidden(true)} style={{ padding: '8px 12px', background: '#e5e7eb', color: '#374151', border: 'none', borderRadius: '6px', cursor: 'pointer' }}>
            Plus tard
          </button>
        </div>
      </div>
    </div>
  );
}

===== FICHIER : src/components/Messages.tsx =====
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';
import { INTRO_CTXS } from '../lib/format';

type Conv = { id: string; otherId: string; name: string; status: string; requesterId: string | null; expiresAt: string | null; context: string | null };
type Msg = { id: string; sender_id: string; body: string; created_at: string; delivered_at: string | null; read_at: string | null };
type Found = { id: string; display_name: string };

const effective = (c: Conv) => (c.status === 'pending' && c.expiresAt && new Date(c.expiresAt) < new Date() ? 'expired' : c.status);

function Thread({ conv, userId, onBack, onChanged }: { conv: Conv; userId: string; onBack: () => void; onChanged: () => void }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [status, setStatus] = useState(effective(conv));
  const [isBlocked, setIsBlocked] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const mineRequest = conv.requesterId === userId;

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from('messages').select('id,sender_id,body,created_at,delivered_at,read_at')
      .eq('conversation_id', conv.id).order('created_at').limit(200);
    if (err) { setError(frError(err)); return; }
    setMsgs((data ?? []) as Msg[]);
    void supabase.rpc('komya_mark_read', { cid: conv.id });
  }, [conv.id]);

  useEffect(() => {
    void supabase.from('blocks').select('id').eq('blocker_id', userId).eq('blocked_id', conv.otherId).maybeSingle()
      .then(({ data }) => setIsBlocked(!!data));
  }, [userId, conv.otherId]);

  useEffect(() => {
    void load();
    const ch = supabase.channel(`msg-${conv.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conv.id}` }, () => void load())
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [conv.id, load]);
  useEffect(() => { bottom.current?.scrollIntoView({ block: 'end' }); }, [msgs.length]);

  const canSend = status === 'active' || (status === 'pending' && mineRequest && msgs.length === 0);

  async function send(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    const { error: err } = await supabase.from('messages').insert({ conversation_id: conv.id, sender_id: userId, body });
    if (err) setError(frError(err)); else { setDraft(''); setError(''); void load(); }
  }
  async function respond(accept: boolean) {
    const { error: err } = await supabase.rpc('komya_respond_message_request', { cid: conv.id, accept });
    if (err) { setError(frError(err)); return; }
    setStatus(accept ? 'active' : 'declined'); onChanged();
  }
  async function block() {
    const { error: err } = await supabase.from('blocks').insert({ blocker_id: userId, blocked_id: conv.otherId });
    if (err) setError(frError(err)); 
    else { setInfo('Membre bloqué : il ne peut plus vous écrire.'); setIsBlocked(true); }
  }
  async function unblock() {
    const { error: err } = await supabase.from('blocks').delete().eq('blocker_id', userId).eq('blocked_id', conv.otherId);
    if (err) setError(frError(err)); 
    else { setInfo('Membre débloqué : vous pouvez à nouveau échanger.'); setIsBlocked(false); }
  }

  return (
    <>
      <button className="secondary" onClick={onBack}>← Messages</button>
      <h2>{conv.name}</h2>
      {conv.context && <p><small>Motif : {conv.context}</small></p>}
      {error && <p className="error" role="alert">{error}</p>}
      {info && <p role="status">{info}</p>}
      {status === 'pending' && !mineRequest && (
        <div className="card">
          <b>{conv.name} souhaite vous écrire</b>
          <p><small>Vous ne partagez pas encore de réseau. Acceptez pour démarrer la conversation.</small></p>
          <div className="row"><button onClick={() => void respond(true)}>Accepter</button><button className="secondary" onClick={() => void respond(false)}>Refuser</button></div>
        </div>
      )}
      <div className="thread">
        {msgs.length === 0 && <p>{canSend ? 'Présentez-vous en un message : le membre pourra accepter votre demande.' : 'Aucun message.'}</p>}
        {msgs.map(m => (
          <div key={m.id} className={m.sender_id === userId ? 'bubble me' : 'bubble'}>
            {m.body}<small>{new Date(m.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}{m.sender_id === userId && <span className={m.read_at ? 'tick read' : 'tick'} title={m.read_at ? 'Lu' : m.delivered_at ? 'Reçu' : 'Envoyé'} aria-label={m.read_at ? 'Message lu' : m.delivered_at ? 'Message reçu' : 'Message envoyé'}>{m.delivered_at || m.read_at ? ' ✓✓' : ' ✓'}</span>}</small>
          </div>
        ))}
        <div ref={bottom} />
      </div>
      {status === 'pending' && mineRequest && msgs.length > 0 && <p><small>Demande envoyée. Vous pourrez continuer dès que {conv.name} l’aura acceptée.</small></p>}
      {status === 'declined' && <p><small>Cette demande a été déclinée.</small></p>}
      {status === 'expired' && <p><small>Cette demande a expiré.</small></p>}
      {canSend && (
        <form className="composer" onSubmit={e => void send(e)}>
          <input aria-label="Votre message" placeholder="Votre message" maxLength={5000} value={draft} onChange={e => setDraft(e.target.value)} />
          <button disabled={!draft.trim()}>Envoyer</button>
        </form>
      )}
      
      {isBlocked ? (
        <button className="secondary" onClick={() => void unblock()}>Débloquer ce membre</button>
      ) : (
        <button className="secondary" onClick={() => void block()}>Bloquer ce membre</button>
      )}
    </>
  );
}

export default function Messages({ userId }: { userId: string }) {
  const [convs, setConvs] = useState<Conv[]>([]);
  const [open, setOpen] = useState<Conv | null>(null);
  const [search, setSearch] = useState('');
  const [reason, setReason] = useState(INTRO_CTXS[0]);
  const [found, setFound] = useState<Found[]>([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const mine = await supabase.from('conversation_members').select('conversation_id').eq('user_id', userId);
    if (mine.error) { setError(frError(mine.error)); return; }
    const ids = (mine.data ?? []).map(r => r.conversation_id as string);
    if (ids.length === 0) { setConvs([]); return; }
    const [cs, others] = await Promise.all([
      supabase.from('conversations').select('id,status,requester_id,expires_at,context').in('id', ids),
      supabase.from('conversation_members').select('conversation_id,user_id,profiles(display_name)').in('conversation_id', ids).neq('user_id', userId),
    ]);
    if (cs.error || others.error) { setError(frError(cs.error ?? others.error, '')); return; }
    const meta = new Map((cs.data ?? []).map(c => [c.id as string, c]));
    setConvs((others.data ?? []).map(o => {
      const c = meta.get(o.conversation_id as string);
      return {
        id: o.conversation_id as string, otherId: o.user_id as string,
        name: (o.profiles as unknown as { display_name: string } | null)?.display_name ?? 'Membre KOMYA',
        status: (c?.status as string) ?? 'active', requesterId: (c?.requester_id as string | null) ?? null,
        expiresAt: (c?.expires_at as string | null) ?? null, context: (c?.context as string | null) ?? null,
      };
    }));
  }, [userId]);
  useEffect(() => { void load(); }, [load]);

  async function find() {
    const term = search.trim().replace(/[%_]/g, '');
    if (!term) return;
    const { data, error: err } = await supabase.from('profiles').select('id,display_name').ilike('display_name', `%${term}%`).neq('id', userId).limit(8);
    if (err) setError(frError(err)); else setFound((data ?? []) as Found[]);
  }
  async function start(f: Found) {
    const { data, error: err } = await supabase.rpc('komya_start_conversation', { other: f.id, ctx: reason.trim() || null });
    if (err) { setError(frError(err)); return; }
    const cid = data as string;
    const { data: c } = await supabase.from('conversations').select('status,requester_id,expires_at,context').eq('id', cid).single();
    setOpen({ id: cid, otherId: f.id, name: f.display_name, status: (c?.status as string) ?? 'active', requesterId: (c?.requester_id as string | null) ?? userId,
      expiresAt: (c?.expires_at as string | null) ?? null, context: (c?.context as string | null) ?? null });
    setFound([]); setSearch(''); setReason(INTRO_CTXS[0]); void load();
  }
  async function respond(c: Conv, accept: boolean) {
    const { error: err } = await supabase.rpc('komya_respond_message_request', { cid: c.id, accept });
    if (err) setError(frError(err)); else void load();
  }

  if (open) return <Thread conv={open} userId={userId} onBack={() => { setOpen(null); void load(); }} onChanged={() => void load()} />;

  const received = convs.filter(c => effective(c) === 'pending' && c.requesterId !== userId);
  const active = convs.filter(c => effective(c) === 'active');
  const sent = convs.filter(c => ['pending', 'expired'].includes(effective(c)) && c.requesterId === userId);
  return (
    <>
      <h2>Messages</h2>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="card">
        <b>Nouvelle conversation</b>
        <input aria-label="Nom du membre" placeholder="Rechercher un membre" value={search} onChange={e => setSearch(e.target.value)} />
        <select aria-label="Motif" value={reason} onChange={e => setReason(e.target.value)}>{INTRO_CTXS.map(c => <option key={c}>{c}</option>)}</select>
        <button className="secondary" onClick={() => void find()}>Rechercher</button>
        <p><small>Si vous partagez un réseau, la conversation démarre tout de suite. Sinon, le membre doit d’abord accepter votre demande (valable 7 jours).</small></p>
        {found.map(f => <p key={f.id}>{f.display_name} <button onClick={() => void start(f)}>Écrire</button></p>)}
      </div>
      {received.length > 0 && <h3>Demandes reçues</h3>}
      {received.map(c => (
        <div className="card" key={c.id}>
          <b>{c.name}</b>{c.context && <p><small>{c.context}</small></p>}
          <div className="row">
            <button onClick={() => setOpen(c)}>Lire</button>
            <button onClick={() => void respond(c, true)}>Accepter</button>
            <button className="secondary" onClick={() => void respond(c, false)}>Refuser</button>
          </div>
        </div>
      ))}
      <h3>Conversations</h3>
      {active.length === 0 && <p>Aucune conversation pour le moment.</p>}
      {active.map(c => <div className="card" key={c.id}><b>{c.name}</b> <button onClick={() => setOpen(c)}>Ouvrir</button></div>)}
      {sent.length > 0 && <h3>Demandes envoyées</h3>}
      {sent.map(c => (
        <div className="card" key={c.id}><b>{c.name}</b>{' '}
          <small>{effective(c) === 'expired' ? 'Expirée' : `En attente jusqu’au ${new Date(c.expiresAt ?? Date.now()).toLocaleDateString('fr-FR')}`}</small>{' '}
          <button className="secondary" onClick={() => setOpen(c)}>Ouvrir</button></div>
      ))}
    </>
  );
}

===== FICHIER : src/App.tsx =====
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
const TABS: [Tab, string, string][] = [['home', '🏠', 'Accueil'], ['network', '👥', 'Réseau'], ['publier', '➕', 'Publier'], ['challenges', '🎯', 'Défis'], ['resources', '📚', 'Ressources']];

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [tab, setTab] = useState<Tab>('home');
  const [roles, setRoles] = useState<string[]>([]);
  const [unread, setUnread] = useState(0);
  const [resourceId, setResourceId] = useState<string | null>(null);
  const [startOn, setStartOn] = useState<'provider' | null>(null);
  const [resourcesVisited] = useState(false);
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

  const clearResource = useCallback(() => { setResourceId(null); setStartOn(null); }, []);
  const openResource = useCallback((id: string) => { setResourceId(id); setTab('resources'); }, []);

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
        {tab === 'messages' && <Messages userId={uid} />}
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

===== FICHIER : src/components/Messages.tsx =====
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';
import { INTRO_CTXS } from '../lib/format';

type Conv = { id: string; otherId: string; name: string; status: string; requesterId: string | null; expiresAt: string | null; context: string | null };
type Msg = { id: string; sender_id: string; body: string; created_at: string; delivered_at: string | null; read_at: string | null };
type Found = { id: string; display_name: string };

const effective = (c: Conv) => (c.status === 'pending' && c.expiresAt && new Date(c.expiresAt) < new Date() ? 'expired' : c.status);

function Thread({ conv, userId, onBack, onChanged }: { conv: Conv; userId: string; onBack: () => void; onChanged: () => void }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [status, setStatus] = useState(effective(conv));
  const [isBlocked, setIsBlocked] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const mineRequest = conv.requesterId === userId;

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from('messages').select('id,sender_id,body,created_at,delivered_at,read_at')
      .eq('conversation_id', conv.id).order('created_at').limit(200);
    if (err) { setError(frError(err)); return; }
    setMsgs((data ?? []) as Msg[]);
    void supabase.rpc('komya_mark_read', { cid: conv.id });
  }, [conv.id]);

  useEffect(() => {
    void supabase.from('blocks').select('id').eq('blocker_id', userId).eq('blocked_id', conv.otherId).maybeSingle()
      .then(({ data, error }) => {
        if (error) console.error("Erreur check block:", error);
        setIsBlocked(!!data);
      });
  }, [userId, conv.otherId]);

  useEffect(() => {
    void load();
    const ch = supabase.channel(`msg-${conv.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conv.id}` }, () => void load())
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [conv.id, load]);
  useEffect(() => { bottom.current?.scrollIntoView({ block: 'end' }); }, [msgs.length]);

  const canSend = status === 'active' || (status === 'pending' && mineRequest && msgs.length === 0);

  async function send(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    const { error: err } = await supabase.from('messages').insert({ conversation_id: conv.id, sender_id: userId, body });
    if (err) setError(frError(err)); else { setDraft(''); setError(''); void load(); }
  }
  async function respond(accept: boolean) {
    const { error: err } = await supabase.rpc('komya_respond_message_request', { cid: conv.id, accept });
    if (err) { setError(frError(err)); return; }
    setStatus(accept ? 'active' : 'declined'); onChanged();
  }
  async function block() {
    setError(''); setInfo('');
    const { error: err } = await supabase.from('blocks').insert({ blocker_id: userId, blocked_id: conv.otherId });
    if (err) {
      if (err.code === '23505') { setIsBlocked(true); setInfo('Membre déjà bloqué.'); } 
      else { setError(frError(err)); }
    } else { setInfo('Membre bloqué : il ne peut plus vous écrire.'); setIsBlocked(true); }
  }

  async function unblock() {
    setError(''); setInfo('');
    const { data, error: err } = await supabase.from('blocks')
      .delete()
      .eq('blocker_id', userId)
      .eq('blocked_id', conv.otherId)
      .select();

    if (err) {
      setError(frError(err)); 
    } else if (!data || data.length === 0) {
      setError("Erreur : Impossible de débloquer (droits insuffisants).");
    } else { 
      setInfo('Membre débloqué : vous pouvez à nouveau échanger.'); 
      setIsBlocked(false); 
    }
  }

  return (
    <>
      <button className="secondary" onClick={onBack}>← Messages</button>
      <h2>{conv.name}</h2>
      {conv.context && <p><small>Motif : {conv.context}</small></p>}
      {error && <p className="error" role="alert">{error}</p>}
      {info && <p role="status">{info}</p>}
      {status === 'pending' && !mineRequest && (
        <div className="card">
          <b>{conv.name} souhaite vous écrire</b>
          <p><small>Vous ne partagez pas encore de réseau. Acceptez pour démarrer la conversation.</small></p>
          <div className="row"><button onClick={() => void respond(true)}>Accepter</button><button className="secondary" onClick={() => void respond(false)}>Refuser</button></div>
        </div>
      )}
      <div className="thread">
        {msgs.length === 0 && <p>{canSend ? 'Présentez-vous en un message : le membre pourra accepter votre demande.' : 'Aucun message.'}</p>}
        {msgs.map(m => (
          <div key={m.id} className={m.sender_id === userId ? 'bubble me' : 'bubble'}>
            {m.body}<small>{new Date(m.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}{m.sender_id === userId && <span className={m.read_at ? 'tick read' : 'tick'} title={m.read_at ? 'Lu' : m.delivered_at ? 'Reçu' : 'Envoyé'} aria-label={m.read_at ? 'Message lu' : m.delivered_at ? 'Message reçu' : 'Message envoyé'}>{m.delivered_at || m.read_at ? ' ✓✓' : ' ✓'}</span>}</small>
          </div>
        ))}
        <div ref={bottom} />
      </div>
      {status === 'pending' && mineRequest && msgs.length > 0 && <p><small>Demande envoyée. Vous pourrez continuer dès que {conv.name} l’aura acceptée.</small></p>}
      {status === 'declined' && <p><small>Cette demande a été déclinée.</small></p>}
      {status === 'expired' && <p><small>Cette demande a expiré.</small></p>}
      {canSend && (
        <form className="composer" onSubmit={e => void send(e)}>
          <input aria-label="Votre message" placeholder="Votre message" maxLength={5000} value={draft} onChange={e => setDraft(e.target.value)} />
          <button disabled={!draft.trim()}>Envoyer</button>
        </form>
      )}
      
      {isBlocked ? (
        <button className="secondary" onClick={() => void unblock()}>Débloquer ce membre</button>
      ) : (
        <button className="secondary" onClick={() => void block()}>Bloquer ce membre</button>
      )}
    </>
  );
}

export default function Messages({ userId }: { userId: string }) {
  const [convs, setConvs] = useState<Conv[]>([]);
  const [open, setOpen] = useState<Conv | null>(null);
  const [search, setSearch] = useState('');
  const [reason, setReason] = useState(INTRO_CTXS[0]);
  const [found, setFound] = useState<Found[]>([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const mine = await supabase.from('conversation_members').select('conversation_id').eq('user_id', userId);
    if (mine.error) { setError(frError(mine.error)); return; }
    const ids = (mine.data ?? []).map(r => r.conversation_id as string);
    if (ids.length === 0) { setConvs([]); return; }
    const [cs, others] = await Promise.all([
      supabase.from('conversations').select('id,status,requester_id,expires_at,context').in('id', ids),
      supabase.from('conversation_members').select('conversation_id,user_id,profiles(display_name)').in('id', ids).neq('user_id', userId),
    ]);
    if (cs.error || others.error) { setError(frError(cs.error ?? others.error, '')); return; }
    const meta = new Map((cs.data ?? []).map(c => [c.id as string, c]));
    setConvs((others.data ?? []).map(o => {
      const c = meta.get(o.conversation_id as string);
      return {
        id: o.conversation_id as string, otherId: o.user_id as string,
        name: (o.profiles as unknown as { display_name: string } | null)?.display_name ?? 'Membre KOMYA',
        status: (c?.status as string) ?? 'active', requesterId: (c?.requester_id as string | null) ?? null,
        expiresAt: (c?.expires_at as string | null) ?? null, context: (c?.context as string | null) ?? null,
      };
    }));
  }, [userId]);
  useEffect(() => { void load(); }, [load]);

  async function find() {
    const term = search.trim().replace(/[%_]/g, '');
    if (!term) return;
    const { data, error: err } = await supabase.from('profiles').select('id,display_name').ilike('display_name', `%${term}%`).neq('id', userId).limit(8);
    if (err) setError(frError(err)); else setFound((data ?? []) as Found[]);
  }
  async function start(f: Found) {
    const { data, error: err } = await supabase.rpc('komya_start_conversation', { other: f.id, ctx: reason.trim() || null });
    if (err) { setError(frError(err)); return; }
    const cid = data as string;
    const { data: c } = await supabase.from('conversations').select('status,requester_id,expires_at,context').eq('id', cid).single();
    setOpen({ id: cid, otherId: f.id, name: f.display_name, status: (c?.status as string) ?? 'active', requesterId: (c?.requester_id as string | null) ?? userId,
      expiresAt: (c?.expires_at as string | null) ?? null, context: (c?.context as string | null) ?? null });
    setFound([]); setSearch(''); setReason(INTRO_CTXS[0]); void load();
  }
  async function respond(c: Conv, accept: boolean) {
    const { error: err } = await supabase.rpc('komya_respond_message_request', { cid: c.id, accept });
    if (err) setError(frError(err)); else void load();
  }

  if (open) return <Thread conv={open} userId={userId} onBack={() => { setOpen(null); void load(); }} onChanged={() => void load()} />;

  const received = convs.filter(c => effective(c) === 'pending' && c.requesterId !== userId);
  const active = convs.filter(c => effective(c) === 'active');
  const sent = convs.filter(c => ['pending', 'expired'].includes(effective(c)) && c.requesterId === userId);
  return (
    <>
      <h2>Messages</h2>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="card">
        <b>Nouvelle conversation</b>
        <input aria-label="Nom du membre" placeholder="Rechercher un membre" value={search} onChange={e => setSearch(e.target.value)} />
        <select aria-label="Motif" value={reason} onChange={e => setReason(e.target.value)}>{INTRO_CTXS.map(c => <option key={c}>{c}</option>)}</select>
        <button className="secondary" onClick={() => void find()}>Rechercher</button>
        <p><small>Si vous partagez un réseau, la conversation démarre tout de suite. Sinon, le membre doit d’abord accepter votre demande (valable 7 jours).</small></p>
        {found.map(f => <p key={f.id}>{f.display_name} <button onClick={() => void start(f)}>Écrire</button></p>)}
      </div>
      {received.length > 0 && <h3>Demandes reçues</h3>}
      {received.map(c => (
        <div className="card" key={c.id}>
          <b>{c.name}</b>{c.context && <p><small>{c.context}</small></p>}
          <div className="row">
            <button onClick={() => setOpen(c)}>Lire</button>
            <button onClick={() => void respond(c, true)}>Accepter</button>
            <button className="secondary" onClick={() => void respond(c, false)}>Refuser</button>
          </div>
        </div>
      ))}
      <h3>Conversations</h3>
      {active.length === 0 && <p>Aucune conversation pour le moment.</p>}
      {active.map(c => <div className="card" key={c.id}><b>{c.name}</b> <button onClick={() => setOpen(c)}>Ouvrir</button></div>)}
      {sent.length > 0 && <h3>Demandes envoyées</h3>}
      {sent.map(c => (
        <div className="card" key={c.id}><b>{c.name}</b>{' '}
          <small>{effective(c) === 'expired' ? 'Expirée' : `En attente jusqu’au ${new Date(c.expiresAt ?? Date.now()).toLocaleDateString('fr-FR')}`}</small>{' '}
          <button className="secondary" onClick={() => setOpen(c)}>Ouvrir</button></div>
      ))}
    </>
  );
}

===== FICHIER : src/components/PostCard.tsx =====
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';
import ReportButton from './ReportButton';
import Attachments from './Attachments';
import Avatar from './Avatar';

export type Post = { id: string; category?: string; body: string; created_at: string; author_id: string; pinned?: boolean; views?: number; profiles: { display_name: string; avatar_url?: string | null } | null };
type Comment = { id: string; body: string; created_at: string; author_id: string; profiles: { display_name: string } | null };
type Reaction = { user_id: string; reaction: string };

const REACTIONS: [string, string, string][] = [
  ['like', '❤️', 'J’aime'], 
  ['bravo', '👏', 'Bravo'], 
  ['idea', '💡', 'Inspirant'], 
  ['support', '🤝', 'Soutien']
];

export default function PostCard({ post, userId, onDelete, canModerate = false }: { post: Post; userId: string; onDelete: (id: string) => void; canModerate?: boolean }) {
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [commentsCount, setCommentsCount] = useState(0);
  const [viewsCount, setViewsCount] = useState(post.views || 0);
  const [showReactions, setShowReactions] = useState(false);
  const [draft, setDraft] = useState('');
  const [pinned, setPinned] = useState(!!post.pinned);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let isMounted = true;
    
    async function init() {
      const { data: rData } = await supabase.from('reactions').select('user_id,reaction').eq('post_id', post.id);
      if (isMounted && rData) setReactions(rData as Reaction[]);

      const { count } = await supabase.from('comments').select('*', { count: 'exact', head: true }).eq('post_id', post.id).is('deleted_at', null);
      if (isMounted) setCommentsCount(count || 0);

      await supabase.rpc('komya_increment_post_view', { p_id: post.id });
      if (isMounted) setViewsCount(prev => prev + 1);
    }

    void init();
    return () => { isMounted = false; };
  }, [post.id]);

  async function loadComments() {
    const { data, error: err } = await supabase.from('comments').select('id,body,created_at,author_id,profiles(display_name)')
      .eq('post_id', post.id).is('deleted_at', null).order('created_at').limit(100);
    if (err) setError(frError(err)); 
    else {
      setComments((data ?? []) as unknown as Comment[]);
      setCommentsCount((data ?? []).length);
    }
  }

  async function react(kind: string) {
    setError('');
    const mine = reactions.find(r => r.user_id === userId);
    
    if (mine && mine.reaction === kind) {
      await supabase.from('reactions').delete().eq('post_id', post.id).eq('user_id', userId);
    } else {
      if (mine) await supabase.from('reactions').delete().eq('post_id', post.id).eq('user_id', userId);
      await supabase.from('reactions').insert({ post_id: post.id, user_id: userId, reaction: kind });
    }
    
    const { data } = await supabase.from('reactions').select('user_id,reaction').eq('post_id', post.id);
    setReactions((data ?? []) as Reaction[]);
    setShowReactions(false);
  }

  async function share() {
    const url = window.location.origin + '?post=' + post.id;
    const shareData = {
      title: 'Publication KOMYA',
      text: post.body.substring(0, 100) + (post.body.length > 100 ? '...' : ''),
      url: url,
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (err) {
        console.log('Partage annulé');
      }
    } else {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  async function togglePin() {
    setError('');
    const next = !pinned;
    setPinned(next);
    const { error: err } = await supabase.rpc('komya_toggle_pin', { p_pid: post.id });
    if (err) { setPinned(!next); setError(frError(err)); }
  }

  async function addComment(e: FormEvent) {
    e.preventDefault();
    const { error: err } = await supabase.from('comments').insert({ post_id: post.id, author_id: userId, body: draft.trim() });
    if (err) setError(frError(err)); 
    else { setDraft(''); void loadComments(); }
  }

  async function removeComment(id: string) {
    const { error: err } = await supabase.from('comments').update({ deleted_at: new Date().toISOString() }).eq('id', id);
    if (err) setError(frError(err)); else void loadComments();
  }

  const mine = reactions.find(r => r.user_id === userId)?.reaction;
  const totalReactions = reactions.length;
  const myReactionEmoji = REACTIONS.find(r => r[0] === mine)?.[1];

  return (
    <article className="card">
      <p style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
        <Avatar name={post.profiles?.display_name ?? 'M'} url={post.profiles?.avatar_url} size={36} />
        <b>{post.profiles?.display_name ?? 'Membre KOMYA'}</b>
        {pinned && <small>📌 épinglé</small>}
      </p> 
      {post.category && <small>{post.category}</small>}
      <p style={{ whiteSpace: 'pre-wrap' }}>{post.body}</p>
      <Attachments postId={post.id} />
      
      <div style={{ display: 'flex', gap: 12, fontSize: '0.8em', color: '#666', marginTop: 8 }}>
        <span>{new Date(post.created_at).toLocaleString('fr-FR')}</span>
        <span>👁️ {viewsCount} vues</span>
        <span>💬 {commentsCount} commentaires</span>
      </div>

      <div className="row" style={{ marginTop: 8, position: 'relative' }}>
        
        <div style={{ position: 'relative' }}>
          <button className={mine ? '' : 'secondary'} onClick={() => setShowReactions(!showReactions)}>
            {mine ? `${myReactionEmoji} ${totalReactions}` : `👍 Réagir ${totalReactions || ''}`}
          </button>
          
          {showReactions && (
            <div style={{ 
              position: 'absolute', bottom: '100%', left: 0, marginBottom: 8, 
              background: 'white', border: '1px solid #ddd', borderRadius: 24, 
              padding: '8px 12px', display: 'flex', gap: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.15)', zIndex: 10 
            }}>
              {REACTIONS.map(([k, emoji, label]) => (
                <button key={k} onClick={() => void react(k)} title={label} style={{ background: 'none', border: 'none', fontSize: 24, cursor: 'pointer', padding: 0 }}>
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </div>

        <button className="secondary" onClick={() => (comments ? setComments(null) : void loadComments())}>💬 Commenter</button>
        <button className="secondary" onClick={() => void share()}>{copied ? '✅ Copié !' : '🔗 Partager'}</button>

        {canModerate && <button className="secondary" onClick={() => void togglePin()}>{pinned ? 'Désépingler' : '📌 Épingler'}</button>}
        {(post.author_id === userId || canModerate)
          ? <button className="secondary" onClick={() => onDelete(post.id)}>Supprimer</button>
          : <ReportButton userId={userId} targetType="post" targetId={post.id} />}
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      
      {comments && (
        <div className="comments">
          {comments.length === 0 && <small>Aucun commentaire.</small>}
          {comments.map(c => (
            <p key={c.id}>
              <b>{c.profiles?.display_name ?? 'Membre KOMYA'}</b> : {c.body}{' '}
              {c.author_id === userId
                ? <button className="secondary" onClick={() => void removeComment(c.id)}>Supprimer</button>
                : <ReportButton userId={userId} targetType="comment" targetId={c.id} />}
            </p>
          ))}
          <form onSubmit={e => void addComment(e)}>
            <input aria-label="Votre commentaire" placeholder="Votre commentaire" maxLength={2000} value={draft} onChange={e => setDraft(e.target.value)} />
            <button disabled={!draft.trim()}>Commenter</button>
          </form>
        </div>
      )}
    </article>
  );
}

===== FICHIER : src/components/PostCard.tsx =====
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';
import ReportButton from './ReportButton';
import Attachments from './Attachments';
import Avatar from './Avatar';

export type Post = { id: string; category?: string; body: string; created_at: string; author_id: string; pinned?: boolean; views?: number; profiles: { display_name: string; avatar_url?: string | null } | null };
type Comment = { id: string; body: string; created_at: string; author_id: string; profiles: { display_name: string } | null };
type Reaction = { user_id: string; reaction: string };

const REACTIONS: [string, string, string][] = [
  ['like', '❤️', 'J’aime'], 
  ['bravo', '👏', 'Bravo'], 
  ['idea', '💡', 'Inspirant'], 
  ['support', '🤝', 'Soutien']
];

export default function PostCard({ post, userId, onDelete, canModerate = false }: { post: Post; userId: string; onDelete: (id: string) => void; canModerate?: boolean }) {
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [commentsCount, setCommentsCount] = useState(0);
  const [viewsCount, setViewsCount] = useState(post.views || 0);
  const [showReactions, setShowReactions] = useState(false);
  const [draft, setDraft] = useState('');
  const [pinned, setPinned] = useState(!!post.pinned);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let isMounted = true;
    
    async function init() {
      const { data: rData } = await supabase.from('reactions').select('user_id,reaction').eq('post_id', post.id);
      if (isMounted && rData) setReactions(rData as Reaction[]);

      const { count } = await supabase.from('comments').select('*', { count: 'exact', head: true }).eq('post_id', post.id).is('deleted_at', null);
      if (isMounted) setCommentsCount(count || 0);

      await supabase.rpc('komya_increment_post_view', { p_id: post.id });
      if (isMounted) setViewsCount(prev => prev + 1);
    }

    void init();
    return () => { isMounted = false; };
  }, [post.id]);

  async function loadComments() {
    const { data, error: err } = await supabase.from('comments').select('id,body,created_at,author_id,profiles(display_name)')
      .eq('post_id', post.id).is('deleted_at', null).order('created_at').limit(100);
    if (err) setError(frError(err)); 
    else {
      setComments((data ?? []) as unknown as Comment[]);
      setCommentsCount((data ?? []).length);
    }
  }

  async function react(kind: string) {
    setError('');
    const mine = reactions.find(r => r.user_id === userId);
    
    if (mine && mine.reaction === kind) {
      await supabase.from('reactions').delete().eq('post_id', post.id).eq('user_id', userId);
    } else {
      if (mine) await supabase.from('reactions').delete().eq('post_id', post.id).eq('user_id', userId);
      await supabase.from('reactions').insert({ post_id: post.id, user_id: userId, reaction: kind });
    }
    
    const { data } = await supabase.from('reactions').select('user_id,reaction').eq('post_id', post.id);
    setReactions((data ?? []) as Reaction[]);
    setShowReactions(false);
  }

  async function share() {
    const url = window.location.origin + '?post=' + post.id;
    const shareData = {
      title: 'Publication KOMYA',
      text: post.body.substring(0, 100) + (post.body.length > 100 ? '...' : ''),
      url: url,
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (err) {
        console.log('Partage annulé');
      }
    } else {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  async function togglePin() {
    setError('');
    const next = !pinned;
    setPinned(next);
    const { error: err } = await supabase.rpc('komya_toggle_pin', { p_pid: post.id });
    if (err) { setPinned(!next); setError(frError(err)); }
  }

  async function addComment(e: FormEvent) {
    e.preventDefault();
    const { error: err } = await supabase.from('comments').insert({ post_id: post.id, author_id: userId, body: draft.trim() });
    if (err) setError(frError(err)); 
    else { setDraft(''); void loadComments(); }
  }

  async function removeComment(id: string) {
    const { error: err } = await supabase.from('comments').update({ deleted_at: new Date().toISOString() }).eq('id', id);
    if (err) setError(frError(err)); else void loadComments();
  }

  const mine = reactions.find(r => r.user_id === userId)?.reaction;
  const totalReactions = reactions.length;
  const myReactionEmoji = REACTIONS.find(r => r[0] === mine)?.[1];

  return (
    <article className="card">
      <p style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
        <Avatar name={post.profiles?.display_name ?? 'M'} url={post.profiles?.avatar_url} size={36} />
        <b>{post.profiles?.display_name ?? 'Membre KOMYA'}</b>
        {pinned && <small>📌 épinglé</small>}
      </p> 
      {post.category && <small>{post.category}</small>}
      <p style={{ whiteSpace: 'pre-wrap' }}>{post.body}</p>
      <Attachments postId={post.id} />
      
      <div style={{ display: 'flex', gap: 12, fontSize: '0.8em', color: '#666', marginTop: 8 }}>
        <span>{new Date(post.created_at).toLocaleString('fr-FR')}</span>
        <span>👁️ {viewsCount} vues</span>
        <span>💬 {commentsCount} commentaires</span>
      </div>

      <div className="row" style={{ marginTop: 8, position: 'relative' }}>
        
        <div style={{ position: 'relative' }}>
          <button className={mine ? '' : 'secondary'} onClick={() => setShowReactions(!showReactions)}>
            {mine ? `${myReactionEmoji} ${totalReactions}` : `👍 Réagir ${totalReactions || ''}`}
          </button>
          
          {showReactions && (
            <div style={{ 
              position: 'absolute', bottom: '100%', left: 0, marginBottom: 8, 
              background: 'white', border: '1px solid #ddd', borderRadius: 24, 
              padding: '8px 12px', display: 'flex', gap: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.15)', zIndex: 10 
            }}>
              {REACTIONS.map(([k, emoji, label]) => (
                <button key={k} onClick={() => void react(k)} title={label} style={{ background: 'none', border: 'none', fontSize: 24, cursor: 'pointer', padding: 0 }}>
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </div>

        <button className="secondary" onClick={() => (comments ? setComments(null) : void loadComments())}>💬 Commenter</button>
        <button className="secondary" onClick={() => void share()}>{copied ? '✅ Copié !' : '🔗 Partager'}</button>

        {canModerate && <button className="secondary" onClick={() => void togglePin()}>{pinned ? 'Désépingler' : '📌 Épingler'}</button>}
        {(post.author_id === userId || canModerate)
          ? <button className="secondary" onClick={() => onDelete(post.id)}>Supprimer</button>
          : <ReportButton userId={userId} targetType="post" targetId={post.id} />}
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      
      {comments && (
        <div className="comments">
          {comments.length === 0 && <small>Aucun commentaire.</small>}
          {comments.map(c => (
            <p key={c.id}>
              <b>{c.profiles?.display_name ?? 'Membre KOMYA'}</b> : {c.body}{' '}
              {c.author_id === userId
                ? <button className="secondary" onClick={() => void removeComment(c.id)}>Supprimer</button>
                : <ReportButton userId={userId} targetType="comment" targetId={c.id} />}
            </p>
          ))}
          <form onSubmit={e => void addComment(e)}>
            <input aria-label="Votre commentaire" placeholder="Votre commentaire" maxLength={2000} value={draft} onChange={e => setDraft(e.target.value)} />
            <button disabled={!draft.trim()}>Commenter</button>
          </form>
        </div>
      )}
    </article>
  );
}
===== FICHIER : src/components/Messages.tsx =====
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';
import { INTRO_CTXS } from '../lib/format';

type Conv = { id: string; otherId: string; name: string; status: string; requesterId: string | null; expiresAt: string | null; context: string | null };
type Msg = { id: string; sender_id: string; body: string; created_at: string; delivered_at: string | null; read_at: string | null };
type Found = { id: string; display_name: string };

const effective = (c: Conv) => (c.status === 'pending' && c.expiresAt && new Date(c.expiresAt) < new Date() ? 'expired' : c.status);

function Thread({ conv, userId, onBack, onChanged }: { conv: Conv; userId: string; onBack: () => void; onChanged: () => void }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [status, setStatus] = useState(effective(conv));
  const [isBlocked, setIsBlocked] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const mineRequest = conv.requesterId === userId;

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from('messages').select('id,sender_id,body,created_at,delivered_at,read_at')
      .eq('conversation_id', conv.id).order('created_at').limit(200);
    if (err) { setError(frError(err)); return; }
    setMsgs((data ?? []) as Msg[]);
    void supabase.rpc('komya_mark_read', { cid: conv.id });
  }, [conv.id]);

  useEffect(() => {
    void supabase.from('blocks').select('id').eq('blocker_id', userId).eq('blocked_id', conv.otherId).maybeSingle()
      .then(({ data, error }) => {
        if (error) console.error("Erreur check block:", error);
        setIsBlocked(!!data);
      });
  }, [userId, conv.otherId]);

  useEffect(() => {
    void load();
    const ch = supabase.channel(`msg-${conv.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conv.id}` }, () => void load())
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [conv.id, load]);
  useEffect(() => { bottom.current?.scrollIntoView({ block: 'end' }); }, [msgs.length]);

  const canSend = status === 'active' || (status === 'pending' && mineRequest && msgs.length === 0);

  async function send(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    const { error: err } = await supabase.from('messages').insert({ conversation_id: conv.id, sender_id: userId, body });
    if (err) setError(frError(err)); else { setDraft(''); setError(''); void load(); }
  }
  async function respond(accept: boolean) {
    const { error: err } = await supabase.rpc('komya_respond_message_request', { cid: conv.id, accept });
    if (err) { setError(frError(err)); return; }
    setStatus(accept ? 'active' : 'declined'); onChanged();
  }
  async function block() {
    setError(''); setInfo('');
    const { error: err } = await supabase.from('blocks').insert({ blocker_id: userId, blocked_id: conv.otherId });
    if (err) {
      if (err.code === '23505') { setIsBlocked(true); setInfo('Membre déjà bloqué.'); } 
      else { setError(frError(err)); }
    } else { setInfo('Membre bloqué : il ne peut plus vous écrire.'); setIsBlocked(true); }
  }

  async function unblock() {
    setError(''); setInfo('');
    const { data, error: err } = await supabase.from('blocks')
      .delete()
      .eq('blocker_id', userId)
      .eq('blocked_id', conv.otherId)
      .select();

    if (err) {
      setError(frError(err)); 
    } else if (!data || data.length === 0) {
      setError("Erreur : Impossible de débloquer (droits insuffisants).");
    } else { 
      setInfo('Membre débloqué : vous pouvez à nouveau échanger.'); 
      setIsBlocked(false); 
    }
  }

  return (
    <>
      <button className="secondary" onClick={onBack}>← Messages</button>
      <h2>{conv.name}</h2>
      {conv.context && <p><small>Motif : {conv.context}</small></p>}
      {error && <p className="error" role="alert">{error}</p>}
      {info && <p role="status">{info}</p>}
      {status === 'pending' && !mineRequest && (
        <div className="card">
          <b>{conv.name} souhaite vous écrire</b>
          <p><small>Vous ne partagez pas encore de réseau. Acceptez pour démarrer la conversation.</small></p>
          <div className="row"><button onClick={() => void respond(true)}>Accepter</button><button className="secondary" onClick={() => void respond(false)}>Refuser</button></div>
        </div>
      )}
      <div className="thread">
        {msgs.length === 0 && <p>{canSend ? 'Présentez-vous en un message : le membre pourra accepter votre demande.' : 'Aucun message.'}</p>}
        {msgs.map(m => (
          <div key={m.id} className={m.sender_id === userId ? 'bubble me' : 'bubble'}>
            {m.body}<small>{new Date(m.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}{m.sender_id === userId && <span className={m.read_at ? 'tick read' : 'tick'} title={m.read_at ? 'Lu' : m.delivered_at ? 'Reçu' : 'Envoyé'} aria-label={m.read_at ? 'Message lu' : m.delivered_at ? 'Message reçu' : 'Message envoyé'}>{m.delivered_at || m.read_at ? ' ✓✓' : ' ✓'}</span>}</small>
          </div>
        ))}
        <div ref={bottom} />
      </div>
      {status === 'pending' && mineRequest && msgs.length > 0 && <p><small>Demande envoyée. Vous pourrez continuer dès que {conv.name} l’aura acceptée.</small></p>}
      {status === 'declined' && <p><small>Cette demande a été déclinée.</small></p>}
      {status === 'expired' && <p><small>Cette demande a expiré.</small></p>}
      {canSend && (
        <form className="composer" onSubmit={e => void send(e)}>
          <input aria-label="Votre message" placeholder="Votre message" maxLength={5000} value={draft} onChange={e => setDraft(e.target.value)} />
          <button disabled={!draft.trim()}>Envoyer</button>
        </form>
      )}
      
      {isBlocked ? (
        <button className="secondary" onClick={() => void unblock()}>Débloquer ce membre</button>
      ) : (
        <button className="secondary" onClick={() => void block()}>Bloquer ce membre</button>
      )}
    </>
  );
}

export default function Messages({ userId }: { userId: string }) {
  const [convs, setConvs] = useState<Conv[]>([]);
  const [open, setOpen] = useState<Conv | null>(null);
  const [search, setSearch] = useState('');
  const [reason, setReason] = useState(INTRO_CTXS[0]);
  const [found, setFound] = useState<Found[]>([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const mine = await supabase.from('conversation_members').select('conversation_id').eq('user_id', userId);
    if (mine.error) { setError(frError(mine.error)); return; }
    const ids = (mine.data ?? []).map(r => r.conversation_id as string);
    if (ids.length === 0) { setConvs([]); return; }
    
    const [cs, others] = await Promise.all([
      supabase.from('conversations').select('id,status,requester_id,expires_at,context').in('id', ids),
      supabase.from('conversation_members').select('conversation_id,user_id,profiles(display_name)').in('conversation_id', ids).neq('user_id', userId),
    ]);
    if (cs.error || others.error) { setError(frError(cs.error ?? others.error, '')); return; }
    const meta = new Map((cs.data ?? []).map(c => [c.id as string, c]));
    setConvs((others.data ?? []).map(o => {
      const c = meta.get(o.conversation_id as string);
      return {
        id: o.conversation_id as string, otherId: o.user_id as string,
        name: (o.profiles as unknown as { display_name: string } | null)?.display_name ?? 'Membre KOMYA',
        status: (c?.status as string) ?? 'active', requesterId: (c?.requester_id as string | null) ?? null,
        expiresAt: (c?.expires_at as string | null) ?? null, context: (c?.context as string | null) ?? null,
      };
    }));
  }, [userId]);
  useEffect(() => { void load(); }, [load]);

  async function find() {
    const term = search.trim().replace(/[%_]/g, '');
    if (!term) return;
    const { data, error: err } = await supabase.from('profiles').select('id,display_name').ilike('display_name', `%${term}%`).neq('id', userId).limit(8);
    if (err) setError(frError(err)); else setFound((data ?? []) as Found[]);
  }
  async function start(f: Found) {
    const { data, error: err } = await supabase.rpc('komya_start_conversation', { other: f.id, ctx: reason.trim() || null });
    if (err) { setError(frError(err)); return; }
    const cid = data as string;
    const { data: c } = await supabase.from('conversations').select('status,requester_id,expires_at,context').eq('id', cid).single();
    setOpen({ id: cid, otherId: f.id, name: f.display_name, status: (c?.status as string) ?? 'active', requesterId: (c?.requester_id as string | null) ?? userId,
      expiresAt: (c?.expires_at as string | null) ?? null, context: (c?.context as string | null) ?? null });
    setFound([]); setSearch(''); setReason(INTRO_CTXS[0]); void load();
  }
  async function respond(c: Conv, accept: boolean) {
    const { error: err } = await supabase.rpc('komya_respond_message_request', { cid: c.id, accept });
    if (err) setError(frError(err)); else void load();
  }

  if (open) return <Thread conv={open} userId={userId} onBack={() => { setOpen(null); void load(); }} onChanged={() => void load()} />;

  const received = convs.filter(c => effective(c) === 'pending' && c.requesterId !== userId);
  const active = convs.filter(c => effective(c) === 'active');
  const sent = convs.filter(c => ['pending', 'expired'].includes(effective(c)) && c.requesterId === userId);
  return (
    <>
      <h2>Messages</h2>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="card">
        <b>Nouvelle conversation</b>
        <input aria-label="Nom du membre" placeholder="Rechercher un membre" value={search} onChange={e => setSearch(e.target.value)} />
        <select aria-label="Motif" value={reason} onChange={e => setReason(e.target.value)}>{INTRO_CTXS.map(c => <option key={c}>{c}</option>)}</select>
        <button className="secondary" onClick={() => void find()}>Rechercher</button>
        <p><small>Si vous partagez un réseau, la conversation démarre tout de suite. Sinon, le membre doit d’abord accepter votre demande (valable 7 jours).</small></p>
        {found.map(f => <p key={f.id}>{f.display_name} <button onClick={() => void start(f)}>Écrire</button></p>)}
      </div>
      {received.length > 0 && <h3>Demandes reçues</h3>}
      {received.map(c => (
        <div className="card" key={c.id}>
          <b>{c.name}</b>{c.context && <p><small>{c.context}</small></p>}
          <div className="row">
            <button onClick={() => setOpen(c)}>Lire</button>
            <button onClick={() => void respond(c, true)}>Accepter</button>
            <button className="secondary" onClick={() => void respond(c, false)}>Refuser</button>
          </div>
        </div>
      ))}
      <h3>Conversations</h3>
      {active.length === 0 && <p>Aucune conversation pour le moment.</p>}
      {active.map(c => <div className="card" key={c.id}><b>{c.name}</b> <button onClick={() => setOpen(c)}>Ouvrir</button></div>)}
      {sent.length > 0 && <h3>Demandes envoyées</h3>}
      {sent.map(c => (
        <div className="card" key={c.id}><b>{c.name}</b>{' '}
          <small>{effective(c) === 'expired' ? 'Expirée' : `En attente jusqu’au ${new Date(c.expiresAt ?? Date.now()).toLocaleDateString('fr-FR')}`}</small>{' '}
          <button className="secondary" onClick={() => setOpen(c)}>Ouvrir</button></div>
      ))}
    </>
  );
}

===== FICHIER : src/components/Messages.tsx =====
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';
import { INTRO_CTXS } from '../lib/format';

type Conv = { id: string; otherId: string; name: string; status: string; requesterId: string | null; expiresAt: string | null; context: string | null };
type Msg = { id: string; sender_id: string; body: string; created_at: string; delivered_at: string | null; read_at: string | null };
type Found = { id: string; display_name: string };

const effective = (c: Conv) => (c.status === 'pending' && c.expiresAt && new Date(c.expiresAt) < new Date() ? 'expired' : c.status);

function Thread({ conv, userId, onBack, onChanged }: { conv: Conv; userId: string; onBack: () => void; onChanged: () => void }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [status, setStatus] = useState(effective(conv));
  const [isBlocked, setIsBlocked] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const mineRequest = conv.requesterId === userId;

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from('messages').select('id,sender_id,body,created_at,delivered_at,read_at')
      .eq('conversation_id', conv.id).order('created_at').limit(200);
    if (err) { setError(frError(err)); return; }
    setMsgs((data ?? []) as Msg[]);
    void supabase.rpc('komya_mark_read', { cid: conv.id });
  }, [conv.id]);

  useEffect(() => {
    void supabase.from('blocks').select('id').eq('blocker_id', userId).eq('blocked_id', conv.otherId).maybeSingle()
      .then(({ data, error }) => {
        if (error) console.error("Erreur check block:", error);
        setIsBlocked(!!data);
      });
  }, [userId, conv.otherId]);

  useEffect(() => {
    void load();
    const ch = supabase.channel(`msg-${conv.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conv.id}` }, () => void load())
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [conv.id, load]);
  useEffect(() => { bottom.current?.scrollIntoView({ block: 'end' }); }, [msgs.length]);

  const canSend = status === 'active' || (status === 'pending' && mineRequest && msgs.length === 0);

  async function send(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    const { error: err } = await supabase.from('messages').insert({ conversation_id: conv.id, sender_id: userId, body });
    if (err) setError(frError(err)); else { setDraft(''); setError(''); void load(); }
  }
  async function respond(accept: boolean) {
    const { error: err } = await supabase.rpc('komya_respond_message_request', { cid: conv.id, accept });
    if (err) { setError(frError(err)); return; }
    setStatus(accept ? 'active' : 'declined'); onChanged();
  }
  async function block() {
    setError(''); setInfo('');
    const { error: err } = await supabase.from('blocks').insert({ blocker_id: userId, blocked_id: conv.otherId });
    if (err) {
      if (err.code === '23505') { setIsBlocked(true); setInfo('Membre déjà bloqué.'); } 
      else { setError(frError(err)); }
    } else { setInfo('Membre bloqué : il ne peut plus vous écrire.'); setIsBlocked(true); }
  }

  async function unblock() {
    setError(''); setInfo('');
    const { data, error: err } = await supabase.from('blocks')
      .delete()
      .eq('blocker_id', userId)
      .eq('blocked_id', conv.otherId)
      .select();

    if (err) {
      setError(frError(err)); 
    } else if (!data || data.length === 0) {
      setError("Erreur : Impossible de débloquer (droits insuffisants).");
    } else { 
      setInfo('Membre débloqué : vous pouvez à nouveau échanger.'); 
      setIsBlocked(false); 
    }
  }

  return (
    <>
      <button className="secondary" onClick={onBack}>← Messages</button>
      <h2>{conv.name}</h2>
      {conv.context && <p><small>Motif : {conv.context}</small></p>}
      {error && <p className="error" role="alert">{error}</p>}
      {info && <p role="status">{info}</p>}
      {status === 'pending' && !mineRequest && (
        <div className="card">
          <b>{conv.name} souhaite vous écrire</b>
          <p><small>Vous ne partagez pas encore de réseau. Acceptez pour démarrer la conversation.</small></p>
          <div className="row"><button onClick={() => void respond(true)}>Accepter</button><button className="secondary" onClick={() => void respond(false)}>Refuser</button></div>
        </div>
      )}
      <div className="thread">
        {msgs.length === 0 && <p>{canSend ? 'Présentez-vous en un message : le membre pourra accepter votre demande.' : 'Aucun message.'}</p>}
        {msgs.map(m => (
          <div key={m.id} className={m.sender_id === userId ? 'bubble me' : 'bubble'}>
            {m.body}<small>{new Date(m.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}{m.sender_id === userId && <span className={m.read_at ? 'tick read' : 'tick'} title={m.read_at ? 'Lu' : m.delivered_at ? 'Reçu' : 'Envoyé'} aria-label={m.read_at ? 'Message lu' : m.delivered_at ? 'Message reçu' : 'Message envoyé'}>{m.delivered_at || m.read_at ? ' ✓✓' : ' ✓'}</span>}</small>
          </div>
        ))}
        <div ref={bottom} />
      </div>
      {status === 'pending' && mineRequest && msgs.length > 0 && <p><small>Demande envoyée. Vous pourrez continuer dès que {conv.name} l’aura acceptée.</small></p>}
      {status === 'declined' && <p><small>Cette demande a été déclinée.</small></p>}
      {status === 'expired' && <p><small>Cette demande a expiré.</small></p>}
      {canSend && (
        <form className="composer" onSubmit={e => void send(e)}>
          <input aria-label="Votre message" placeholder="Votre message" maxLength={5000} value={draft} onChange={e => setDraft(e.target.value)} />
          <button disabled={!draft.trim()}>Envoyer</button>
        </form>
      )}
      
      {isBlocked ? (
        <button className="secondary" onClick={() => void unblock()}>Débloquer ce membre</button>
      ) : (
        <button className="secondary" onClick={() => void block()}>Bloquer ce membre</button>
      )}
    </>
  );
}

export default function Messages({ userId }: { userId: string }) {
  const [convs, setConvs] = useState<Conv[]>([]);
  const [open, setOpen] = useState<Conv | null>(null);
  const [search, setSearch] = useState('');
  const [reason, setReason] = useState(INTRO_CTXS[0]);
  const [found, setFound] = useState<Found[]>([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const mine = await supabase.from('conversation_members').select('conversation_id').eq('user_id', userId);
    if (mine.error) { setError(frError(mine.error)); return; }
    const ids = (mine.data ?? []).map(r => r.conversation_id as string);
    if (ids.length === 0) { setConvs([]); return; }
    
    const [cs, others] = await Promise.all([
      supabase.from('conversations').select('id,status,requester_id,expires_at,context').in('id', ids),
      supabase.from('conversation_members').select('conversation_id,user_id,profiles(display_name)').in('conversation_id', ids).neq('user_id', userId),
    ]);
    if (cs.error || others.error) { setError(frError(cs.error ?? others.error, '')); return; }
    const meta = new Map((cs.data ?? []).map(c => [c.id as string, c]));
    setConvs((others.data ?? []).map(o => {
      const c = meta.get(o.conversation_id as string);
      return {
        id: o.conversation_id as string, otherId: o.user_id as string,
        name: (o.profiles as unknown as { display_name: string } | null)?.display_name ?? 'Membre KOMYA',
        status: (c?.status as string) ?? 'active', requesterId: (c?.requester_id as string | null) ?? null,
        expiresAt: (c?.expires_at as string | null) ?? null, context: (c?.context as string | null) ?? null,
      };
    }));
  }, [userId]);
  useEffect(() => { void load(); }, [load]);

  async function find() {
    const term = search.trim().replace(/[%_]/g, '');
    if (!term) return;
    const { data, error: err } = await supabase.from('profiles').select('id,display_name').ilike('display_name', `%${term}%`).neq('id', userId).limit(8);
    if (err) setError(frError(err)); else setFound((data ?? []) as Found[]);
  }
  async function start(f: Found) {
    const { data, error: err } = await supabase.rpc('komya_start_conversation', { other: f.id, ctx: reason.trim() || null });
    if (err) { setError(frError(err)); return; }
    const cid = data as string;
    const { data: c } = await supabase.from('conversations').select('status,requester_id,expires_at,context').eq('id', cid).single();
    setOpen({ id: cid, otherId: f.id, name: f.display_name, status: (c?.status as string) ?? 'active', requesterId: (c?.requester_id as string | null) ?? userId,
      expiresAt: (c?.expires_at as string | null) ?? null, context: (c?.context as string | null) ?? null });
    setFound([]); setSearch(''); setReason(INTRO_CTXS[0]); void load();
  }
  async function respond(c: Conv, accept: boolean) {
    const { error: err } = await supabase.rpc('komya_respond_message_request', { cid: c.id, accept });
    if (err) setError(frError(err)); else void load();
  }

  if (open) return <Thread conv={open} userId={userId} onBack={() => { setOpen(null); void load(); }} onChanged={() => void load()} />;

  const received = convs.filter(c => effective(c) === 'pending' && c.requesterId !== userId);
  const active = convs.filter(c => effective(c) === 'active');
  const sent = convs.filter(c => ['pending', 'expired'].includes(effective(c)) && c.requesterId === userId);
  return (
    <>
      <h2>Messages</h2>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="card">
        <b>Nouvelle conversation</b>
        <input aria-label="Nom du membre" placeholder="Rechercher un membre" value={search} onChange={e => setSearch(e.target.value)} />
        <select aria-label="Motif" value={reason} onChange={e => setReason(e.target.value)}>{INTRO_CTXS.map(c => <option key={c}>{c}</option>)}</select>
        <button className="secondary" onClick={() => void find()}>Rechercher</button>
        <p><small>Si vous partagez un réseau, la conversation démarre tout de suite. Sinon, le membre doit d’abord accepter votre demande (valable 7 jours).</small></p>
        {found.map(f => <p key={f.id}>{f.display_name} <button onClick={() => void start(f)}>Écrire</button></p>)}
      </div>
      {received.length > 0 && <h3>Demandes reçues</h3>}
      {received.map(c => (
        <div className="card" key={c.id}>
          <b>{c.name}</b>{c.context && <p><small>{c.context}</small></p>}
          <div className="row">
            <button onClick={() => setOpen(c)}>Lire</button>
            <button onClick={() => void respond(c, true)}>Accepter</button>
            <button className="secondary" onClick={() => void respond(c, false)}>Refuser</button>
          </div>
        </div>
      ))}
      <h3>Conversations</h3>
      {active.length === 0 && <p>Aucune conversation pour le moment.</p>}
      {active.map(c => <div className="card" key={c.id}><b>{c.name}</b> <button onClick={() => setOpen(c)}>Ouvrir</button></div>)}
      {sent.length > 0 && <h3>Demandes envoyées</h3>}
      {sent.map(c => (
        <div className="card" key={c.id}><b>{c.name}</b>{' '}
          <small>{effective(c) === 'expired' ? 'Expirée' : `En attente jusqu’au ${new Date(c.expiresAt ?? Date.now()).toLocaleDateString('fr-FR')}`}</small>{' '}
          <button className="secondary" onClick={() => setOpen(c)}>Ouvrir</button></div>
      ))}
    </>
  );
}

===== FICHIER : src/components/Feed.tsx =====
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';
import { callFn } from '../lib/functions';
import PostCard from './PostCard';
import Lives from './Lives';
import type { Post } from './PostCard';

const PAGE = 20;

export default function Feed({ userId, staff = false }: { userId: string; staff?: boolean }) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [more, setMore] = useState(true);

  const load = useCallback(async (offset: number) => {
    setLoading(true);
    const { data, error: err } = await supabase.from('posts')
      .select('id,body,created_at,author_id,category,pinned,views,profiles!posts_author_id_fkey(display_name,avatar_url)')
      .is('deleted_at', null).is('network_id', null).order('pinned', { ascending: false }).order('created_at', { ascending: false }).range(offset, offset + PAGE - 1);
    setLoading(false);
    if (err) { setError(frError(err)); return; }
    const rows = (data ?? []) as unknown as Post[];
    setPosts(prev => (offset === 0 ? rows : [...prev, ...rows]));
    setMore(rows.length === PAGE);
  }, []);
  useEffect(() => { void load(0); }, [load]);

  async function remove(id: string) {
    const msg = await callFn('delete-post', { post_id: id });
    if (msg) setError(msg); else setPosts(p => p.filter(x => x.id !== id));
  }

  return (
    <>
      <section className="hero">
        <small>VOTRE ESPACE ENTREPRENEURIAL</small>
        <h1>Les bonnes connexions font avancer les projets.</h1>
      </section>
      <Lives userId={userId} />
      {error && <p className="error" role="alert">{error}</p>}
      {posts.map(p => <PostCard key={p.id} post={p} userId={userId} canModerate={staff} onDelete={id => void remove(id)} />)}
      {!loading && posts.length === 0 && !error && <p>Aucune publication pour le moment. Appuie sur ➕ Publier pour lancer la conversation.</p>}
      {loading && <p>Chargement…</p>}
      {more && !loading && posts.length > 0 && <button className="secondary" onClick={() => void load(posts.length)}>Voir plus</button>}
    </>
  );
}

===== FICHIER : src/components/PostCard.tsx =====
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';
import ReportButton from './ReportButton';
import Attachments from './Attachments';
import Avatar from './Avatar';

export type Post = { id: string; category?: string; body: string; created_at: string; author_id: string; pinned?: boolean; views?: number; profiles: { display_name: string; avatar_url?: string | null } | null };
type Comment = { id: string; body: string; created_at: string; author_id: string; profiles: { display_name: string } | null };
type Reaction = { user_id: string; reaction: string };

const REACTIONS: [string, string, string][] = [
  ['like', '❤️', 'J’aime'], 
  ['bravo', '👏', 'Bravo'], 
  ['idea', '💡', 'Inspirant'], 
  ['support', '🤝', 'Soutien']
];

const MAX_LENGTH = 250;

export default function PostCard({ post, userId, onDelete, canModerate = false }: { post: Post; userId: string; onDelete: (id: string) => void; canModerate?: boolean }) {
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [commentsCount, setCommentsCount] = useState(0);
  const [viewsCount, setViewsCount] = useState(post.views || 0);
  const [showReactions, setShowReactions] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [draft, setDraft] = useState('');
  const [pinned, setPinned] = useState(!!post.pinned);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function init() {
      const { data: rData } = await supabase.from('reactions').select('user_id,reaction').eq('post_id', post.id);
      if (isMounted && rData) setReactions(rData as Reaction[]);
      const { count } = await supabase.from('comments').select('*', { count: 'exact', head: true }).eq('post_id', post.id).is('deleted_at', null);
      if (isMounted) setCommentsCount(count || 0);
      await supabase.rpc('komya_increment_post_view', { p_id: post.id });
      if (isMounted) setViewsCount(prev => prev + 1);
    }
    void init();
    return () => { isMounted = false; };
  }, [post.id]);

  async function loadComments() {
    const { data, error: err } = await supabase.from('comments').select('id,body,created_at,author_id,profiles(display_name)')
      .eq('post_id', post.id).is('deleted_at', null).order('created_at').limit(100);
    if (err) setError(frError(err)); 
    else { setComments((data ?? []) as unknown as Comment[]); setCommentsCount((data ?? []).length); }
  }

  async function react(kind: string) {
    setError('');
    const mine = reactions.find(r => r.user_id === userId);
    if (mine && mine.reaction === kind) {
      await supabase.from('reactions').delete().eq('post_id', post.id).eq('user_id', userId);
    } else {
      if (mine) await supabase.from('reactions').delete().eq('post_id', post.id).eq('user_id', userId);
      await supabase.from('reactions').insert({ post_id: post.id, user_id: userId, reaction: kind });
    }
    const { data } = await supabase.from('reactions').select('user_id,reaction').eq('post_id', post.id);
    setReactions((data ?? []) as Reaction[]);
    setShowReactions(false);
  }

  async function share() {
    const url = window.location.origin + '?post=' + post.id;
    const shareData = { title: 'Publication KOMYA', text: post.body.substring(0, 100) + (post.body.length > 100 ? '...' : ''), url: url };
    if (navigator.share) {
      try { await navigator.share(shareData); } catch (err) { console.log('Partage annulé'); }
    } else {
      await navigator.clipboard.writeText(url);
      setCopied(true); setTimeout(() => setCopied(false), 2000);
    }
  }

  async function togglePin() {
    setError('');
    const next = !pinned; setPinned(next);
    const { error: err } = await supabase.rpc('komya_toggle_pin', { p_pid: post.id });
    if (err) { setPinned(!next); setError(frError(err)); }
  }

  async function addComment(e: FormEvent) {
    e.preventDefault();
    const { error: err } = await supabase.from('comments').insert({ post_id: post.id, author_id: userId, body: draft.trim() });
    if (err) setError(frError(err)); else { setDraft(''); void loadComments(); }
  }

  async function removeComment(id: string) {
    const { error: err } = await supabase.from('comments').update({ deleted_at: new Date().toISOString() }).eq('id', id);
    if (err) setError(frError(err)); else void loadComments();
  }

  const mine = reactions.find(r => r.user_id === userId)?.reaction;
  const totalReactions = reactions.length;
  const myReactionEmoji = REACTIONS.find(r => r[0] === mine)?.[1];
  const displayBody = isExpanded || post.body.length <= MAX_LENGTH ? post.body : post.body.slice(0, MAX_LENGTH) + '...';

  return (
    <article className="card">
      <p style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
        <Avatar name={post.profiles?.display_name ?? 'M'} url={post.profiles?.avatar_url} size={36} />
        <b>{post.profiles?.display_name ?? 'Membre KOMYA'}</b>
        {pinned && <small>📌 épinglé</small>}
      </p> 
      {post.category && <small>{post.category}</small>}
      <p style={{ whiteSpace: 'pre-wrap' }}>{displayBody}</p>
      {post.body.length > MAX_LENGTH && (
        <button onClick={() => setIsExpanded(!isExpanded)} style={{ background: 'none', border: 'none', color: '#2563eb', padding: 0, cursor: 'pointer', fontWeight: 'bold', marginBottom: 8, fontSize: '0.9em' }}>
          {isExpanded ? 'Lire moins' : 'Lire plus'}
        </button>
      )}
      <Attachments postId={post.id} />
      <div style={{ display: 'flex', gap: 12, fontSize: '0.8em', color: '#666', marginTop: 8 }}>
        <span>{new Date(post.created_at).toLocaleString('fr-FR')}</span>
        <span>👁️ {viewsCount} vues</span>
        <span>💬 {commentsCount} commentaires</span>
      </div>
      <div className="row" style={{ marginTop: 8, position: 'relative' }}>
        <div style={{ position: 'relative' }}>
          <button className={mine ? '' : 'secondary'} onClick={() => setShowReactions(!showReactions)}>
            {mine ? `${myReactionEmoji} ${totalReactions}` : `👍 Réagir ${totalReactions || ''}`}
          </button>
          {showReactions && (
            <div style={{ position: 'absolute', bottom: '100%', left: 0, marginBottom: 8, background: 'white', border: '1px solid #ddd', borderRadius: 24, padding: '8px 12px', display: 'flex', gap: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.15)', zIndex: 10 }}>
              {REACTIONS.map(([k, emoji, label]) => (
                <button key={k} onClick={() => void react(k)} title={label} style={{ background: 'none', border: 'none', fontSize: 24, cursor: 'pointer', padding: 0 }}>{emoji}</button>
              ))}
            </div>
          )}
        </div>
        <button className="secondary" onClick={() => (comments ? setComments(null) : void loadComments())}>💬 Commenter</button>
        <button className="secondary" onClick={() => void share()}>{copied ? '✅ Copié !' : '🔗 Partager'}</button>
        {canModerate && <button className="secondary" onClick={() => void togglePin()}>{pinned ? 'Désépingler' : '📌 Épingler'}</button>}
        {(post.author_id === userId || canModerate)
          ? <button className="secondary" onClick={() => onDelete(post.id)}>Supprimer</button>
          : <ReportButton userId={userId} targetType="post" targetId={post.id} />}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {comments && (
        <div className="comments">
          {comments.length === 0 && <small>Aucun commentaire.</small>}
          {comments.map(c => (
            <p key={c.id}>
              <b>{c.profiles?.display_name ?? 'Membre KOMYA'}</b> : {c.body}{' '}
              {c.author_id === userId ? <button className="secondary" onClick={() => void removeComment(c.id)}>Supprimer</button> : <ReportButton userId={userId} targetType="comment" targetId={c.id} />}
            </p>
          ))}
          <form onSubmit={e => void addComment(e)}>
            <input aria-label="Votre commentaire" placeholder="Votre commentaire" maxLength={2000} value={draft} onChange={e => setDraft(e.target.value)} />
            <button disabled={!draft.trim()}>Commenter</button>
          </form>
        </div>
      )}
    </article>
  );
}

===== FICHIER : src/App.tsx =====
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
  
  // NOUVEAU : État pour le mode sombre
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('theme') === 'dark');
  const uid = session?.user.id;

  // NOUVEAU : Effet pour appliquer le mode sombre au document
  useEffect(() => {
    if (darkMode) {
      document.documentElement.setAttribute('data-theme', 'dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
      localStorage.setItem('theme', 'light');
    }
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
    // Compter les notifications
    const { count } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', uid).is('read_at', null);
    setUnread(count ?? 0);
    
    // Compter les messages non lus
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
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, payload => { 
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

  if (!ready) return <main className="auth"><p>Chargement…</p></main>;
  if (!session || recovery || !uid) return <AuthScreen recovery={recovery} onDone={() => setRecovery(false)} />;

  const staff = roles.length > 0;
  return (
    <>
      <header>
        <img src={logoFull} alt="KOMYA" className="logo" />
        <nav>
          {/* Badge de notification des messages */}
          <button className="secondary" aria-label="Messages" onClick={() => setTab('messages')} style={{ position: 'relative' }}>
            💬
            {msgUnread > 0 && <span style={{ position: 'absolute', top: -5, right: -5, background: '#e74c3c', color: 'white', borderRadius: '50%', padding: '2px 6px', fontSize: 10, fontWeight: 'bold' }}>{msgUnread}</span>}
          </button>
          
          <button className="secondary" aria-label="Notifications" onClick={() => setTab('notifications')}>🔔{unread > 0 ? ` ${unread}` : ''}</button>
          
          {/* Bouton Mode Sombre */}
          <button className="secondary" aria-label="Mode sombre" onClick={() => setDarkMode(!darkMode)}>
            {darkMode ? '☀️' : '🌙'}
          </button>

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
        {tab === 'messages' && <Messages userId={uid} />}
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
===== FICHIER : src/theme.css =====
/* Mode sombre global pour KOMYA */
[data-theme="dark"] {
  filter: invert(1) hue-rotate(180deg);
  background-color: #121212 !important;
}

/* On remet les images et les vidéos à l'endroit pour ne pas les inverser */
[data-theme="dark"] img, 
[data-theme="dark"] video, 
[data-theme="dark"] iframe,
[data-theme="dark"] .logo {
  filter: invert(1) hue-rotate(180deg);
}
===== FICHIER : src/components/PostCard.tsx =====
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';
import ReportButton from './ReportButton';
import Attachments from './Attachments';
import Avatar from './Avatar';

export type Post = { id: string; category?: string; body: string; created_at: string; author_id: string; pinned?: boolean; profiles: { display_name: string; avatar_url?: string | null } | null };
type Comment = { id: string; body: string; created_at: string; author_id: string; profiles: { display_name: string } | null };
type Reaction = { user_id: string; reaction: string };

const REACTIONS: [string, string, string][] = [
  ['like', '❤️', 'J’aime'], 
  ['bravo', '👏', 'Bravo'], 
  ['idea', '💡', 'Inspirant'], 
  ['support', '🤝', 'Soutien']
];

const MAX_LENGTH = 250;

export default function PostCard({ post, userId, onDelete, canModerate = false }: { post: Post; userId: string; onDelete: (id: string) => void; canModerate?: boolean }) {
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [commentsCount, setCommentsCount] = useState(0);
  const [showReactions, setShowReactions] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [draft, setDraft] = useState('');
  const [pinned, setPinned] = useState(!!post.pinned);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function init() {
      const { data: rData } = await supabase.from('reactions').select('user_id,reaction').eq('post_id', post.id);
      if (isMounted && rData) setReactions(rData as Reaction[]);
      const { count } = await supabase.from('comments').select('*', { count: 'exact', head: true }).eq('post_id', post.id).is('deleted_at', null);
      if (isMounted) setCommentsCount(count || 0);
    }
    void init();
    return () => { isMounted = false; };
  }, [post.id]);

  async function loadComments() {
    const { data, error: err } = await supabase.from('comments').select('id,body,created_at,author_id,profiles(display_name)')
      .eq('post_id', post.id).is('deleted_at', null).order('created_at').limit(100);
    if (err) setError(frError(err)); 
    else { setComments((data ?? []) as unknown as Comment[]); setCommentsCount((data ?? []).length); }
  }

  async function react(kind: string) {
    setError('');
    const mine = reactions.find(r => r.user_id === userId);
    if (mine && mine.reaction === kind) {
      await supabase.from('reactions').delete().eq('post_id', post.id).eq('user_id', userId);
    } else {
      if (mine) await supabase.from('reactions').delete().eq('post_id', post.id).eq('user_id', userId);
      await supabase.from('reactions').insert({ post_id: post.id, user_id: userId, reaction: kind });
    }
    const { data } = await supabase.from('reactions').select('user_id,reaction').eq('post_id', post.id);
    setReactions((data ?? []) as Reaction[]);
    setShowReactions(false);
  }

  async function share() {
    const url = window.location.origin + '?post=' + post.id;
    const shareData = { title: 'Publication KOMYA', text: post.body.substring(0, 100) + (post.body.length > 100 ? '...' : ''), url: url };
    if (navigator.share) {
      try { await navigator.share(shareData); } catch (err) { console.log('Partage annulé'); }
    } else {
      await navigator.clipboard.writeText(url);
      setCopied(true); setTimeout(() => setCopied(false), 2000);
    }
  }

  async function togglePin() {
    setError('');
    const next = !pinned; setPinned(next);
    const { error: err } = await supabase.rpc('komya_toggle_pin', { p_pid: post.id });
    if (err) { setPinned(!next); setError(frError(err)); }
  }

  async function addComment(e: FormEvent) {
    e.preventDefault();
    const { error: err } = await supabase.from('comments').insert({ post_id: post.id, author_id: userId, body: draft.trim() });
    if (err) setError(frError(err)); else { setDraft(''); void loadComments(); }
  }

  async function removeComment(id: string) {
    const { error: err } = await supabase.from('comments').update({ deleted_at: new Date().toISOString() }).eq('id', id);
    if (err) setError(frError(err)); else void loadComments();
  }

  const mine = reactions.find(r => r.user_id === userId)?.reaction;
  const totalReactions = reactions.length;
  const myReactionEmoji = REACTIONS.find(r => r[0] === mine)?.[1];
  const displayBody = isExpanded || post.body.length <= MAX_LENGTH ? post.body : post.body.slice(0, MAX_LENGTH) + '...';

  return (
    <article className="card">
      <p style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
        <Avatar name={post.profiles?.display_name ?? 'M'} url={post.profiles?.avatar_url} size={36} />
        <b>{post.profiles?.display_name ?? 'Membre KOMYA'}</b>
        {pinned && <small>📌 épinglé</small>}
      </p> 
      {post.category && <small>{post.category}</small>}
      <p style={{ whiteSpace: 'pre-wrap' }}>{displayBody}</p>
      {post.body.length > MAX_LENGTH && (
        <button onClick={() => setIsExpanded(!isExpanded)} style={{ background: 'none', border: 'none', color: '#2563eb', padding: 0, cursor: 'pointer', fontWeight: 'bold', marginBottom: 8, fontSize: '0.9em' }}>
          {isExpanded ? 'Lire moins' : 'Lire plus'}
        </button>
      )}
      <Attachments postId={post.id} />
      
      <div style={{ display: 'flex', gap: 12, fontSize: '0.8em', color: '#666', marginTop: 8 }}>
        <span>{new Date(post.created_at).toLocaleString('fr-FR')}</span>
        <span>💬 {commentsCount} commentaires</span>
      </div>
      
      <div className="row" style={{ marginTop: 8, position: 'relative' }}>
        <div style={{ position: 'relative' }}>
          <button className={mine ? '' : 'secondary'} onClick={() => setShowReactions(!showReactions)}>
            {mine ? `${myReactionEmoji} ${totalReactions}` : `👍 Réagir ${totalReactions || ''}`}
          </button>
          {showReactions && (
            <div style={{ position: 'absolute', bottom: '100%', left: 0, marginBottom: 8, background: 'white', border: '1px solid #ddd', borderRadius: 24, padding: '8px 12px', display: 'flex', gap: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.15)', zIndex: 10 }}>
              {REACTIONS.map(([k, emoji, label]) => (
                <button key={k} onClick={() => void react(k)} title={label} style={{ background: 'none', border: 'none', fontSize: 24, cursor: 'pointer', padding: 0 }}>{emoji}</button>
              ))}
            </div>
          )}
        </div>
        <button className="secondary" onClick={() => (comments ? setComments(null) : void loadComments())}>💬 Commenter</button>
        <button className="secondary" onClick={() => void share()}>{copied ? '✅ Copié !' : '🔗 Partager'}</button>
        {canModerate && <button className="secondary" onClick={() => void togglePin()}>{pinned ? 'Désépingler' : '📌 Épingler'}</button>}
        {(post.author_id === userId || canModerate)
          ? <button className="secondary" onClick={() => onDelete(post.id)}>Supprimer</button>
          : <ReportButton userId={userId} targetType="post" targetId={post.id} />}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {comments && (
        <div className="comments">
          {comments.length === 0 && <small>Aucun commentaire.</small>}
          {comments.map(c => (
            <p key={c.id}>
              <b>{c.profiles?.display_name ?? 'Membre KOMYA'}</b> : {c.body}{' '}
              {c.author_id === userId ? <button className="secondary" onClick={() => void removeComment(c.id)}>Supprimer</button> : <ReportButton userId={userId} targetType="comment" targetId={c.id} />}
            </p>
          ))}
          <form onSubmit={e => void addComment(e)}>
            <input aria-label="Votre commentaire" placeholder="Votre commentaire" maxLength={2000} value={draft} onChange={e => setDraft(e.target.value)} />
            <button disabled={!draft.trim()}>Commenter</button>
          </form>
        </div>
      )}
    </article>
  );
}
===== FICHIER : src/components/Messages.tsx =====
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';
import { INTRO_CTXS } from '../lib/format';

type Conv = { id: string; otherId: string; name: string; status: string; requesterId: string | null; expiresAt: string | null; context: string | null };
type Msg = { id: string; sender_id: string; body: string; created_at: string; delivered_at: string | null; read_at: string | null };
type Found = { id: string; display_name: string };

const effective = (c: Conv) => (c.status === 'pending' && c.expiresAt && new Date(c.expiresAt) < new Date() ? 'expired' : c.status);

function Thread({ conv, userId, onBack, onChanged, onRead }: { conv: Conv; userId: string; onBack: () => void; onChanged: () => void; onRead: () => void }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [status, setStatus] = useState(effective(conv));
  const [isBlocked, setIsBlocked] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const mineRequest = conv.requesterId === userId;

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from('messages').select('id,sender_id,body,created_at,delivered_at,read_at')
      .eq('conversation_id', conv.id).order('created_at').limit(200);
    if (err) { setError(frError(err)); return; }
    setMsgs((data ?? []) as Msg[]);
    
    // On marque comme lu dans la base de données
    await supabase.rpc('komya_mark_read', { cid: conv.id });
    
    // On prévient le composant parent pour mettre à jour le badge
    onRead();
  }, [conv.id, onRead]);

  useEffect(() => {
    void supabase.from('blocks').select('id').eq('blocker_id', userId).eq('blocked_id', conv.otherId).maybeSingle()
      .then(({ data, error }) => {
        if (error) console.error("Erreur check block:", error);
        setIsBlocked(!!data);
      });
  }, [userId, conv.otherId]);

  useEffect(() => {
    void load();
    const ch = supabase.channel(`msg-${conv.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conv.id}` }, () => void load())
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [conv.id, load]);
  useEffect(() => { bottom.current?.scrollIntoView({ block: 'end' }); }, [msgs.length]);

  const canSend = status === 'active' || (status === 'pending' && mineRequest && msgs.length === 0);

  async function send(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    const { error: err } = await supabase.from('messages').insert({ conversation_id: conv.id, sender_id: userId, body });
    if (err) setError(frError(err)); else { setDraft(''); setError(''); void load(); }
  }
  async function respond(accept: boolean) {
    const { error: err } = await supabase.rpc('komya_respond_message_request', { cid: conv.id, accept });
    if (err) { setError(frError(err)); return; }
    setStatus(accept ? 'active' : 'declined'); onChanged();
  }
  async function block() {
    setError(''); setInfo('');
    const { error: err } = await supabase.from('blocks').insert({ blocker_id: userId, blocked_id: conv.otherId });
    if (err) {
      if (err.code === '23505') { setIsBlocked(true); setInfo('Membre déjà bloqué.'); } 
      else { setError(frError(err)); }
    } else { setInfo('Membre bloqué : il ne peut plus vous écrire.'); setIsBlocked(true); }
  }

  async function unblock() {
    setError(''); setInfo('');
    const { data, error: err } = await supabase.from('blocks')
      .delete()
      .eq('blocker_id', userId)
      .eq('blocked_id', conv.otherId)
      .select();

    if (err) {
      setError(frError(err)); 
    } else if (!data || data.length === 0) {
      setError("Erreur : Impossible de débloquer (droits insuffisants).");
    } else { 
      setInfo('Membre débloqué : vous pouvez à nouveau échanger.'); 
      setIsBlocked(false); 
    }
  }

  return (
    <>
      <button className="secondary" onClick={onBack}>← Messages</button>
      <h2>{conv.name}</h2>
      {conv.context && <p><small>Motif : {conv.context}</small></p>}
      {error && <p className="error" role="alert">{error}</p>}
      {info && <p role="status">{info}</p>}
      {status === 'pending' && !mineRequest && (
        <div className="card">
          <b>{conv.name} souhaite vous écrire</b>
          <p><small>Vous ne partagez pas encore de réseau. Acceptez pour démarrer la conversation.</small></p>
          <div className="row"><button onClick={() => void respond(true)}>Accepter</button><button className="secondary" onClick={() => void respond(false)}>Refuser</button></div>
        </div>
      )}
      <div className="thread">
        {msgs.length === 0 && <p>{canSend ? 'Présentez-vous en un message : le membre pourra accepter votre demande.' : 'Aucun message.'}</p>}
        {msgs.map(m => (
          <div key={m.id} className={m.sender_id === userId ? 'bubble me' : 'bubble'}>
            {m.body}<small>{new Date(m.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}{m.sender_id === userId && <span className={m.read_at ? 'tick read' : 'tick'} title={m.read_at ? 'Lu' : m.delivered_at ? 'Reçu' : 'Envoyé'} aria-label={m.read_at ? 'Message lu' : m.delivered_at ? 'Message reçu' : 'Message envoyé'}>{m.delivered_at || m.read_at ? ' ✓✓' : ' ✓'}</span>}</small>
          </div>
        ))}
        <div ref={bottom} />
      </div>
      {status === 'pending' && mineRequest && msgs.length > 0 && <p><small>Demande envoyée. Vous pourrez continuer dès que {conv.name} l’aura acceptée.</small></p>}
      {status === 'declined' && <p><small>Cette demande a été déclinée.</small></p>}
      {status === 'expired' && <p><small>Cette demande a expiré.</small></p>}
      {canSend && (
        <form className="composer" onSubmit={e => void send(e)}>
          <input aria-label="Votre message" placeholder="Votre message" maxLength={5000} value={draft} onChange={e => setDraft(e.target.value)} />
          <button disabled={!draft.trim()}>Envoyer</button>
        </form>
      )}
      
      {isBlocked ? (
        <button className="secondary" onClick={() => void unblock()}>Débloquer ce membre</button>
      ) : (
        <button className="secondary" onClick={() => void block()}>Bloquer ce membre</button>
      )}
    </>
  );
}

export default function Messages({ userId, onRead }: { userId: string; onRead: () => void }) {
  const [convs, setConvs] = useState<Conv[]>([]);
  const [open, setOpen] = useState<Conv | null>(null);
  const [search, setSearch] = useState('');
  const [reason, setReason] = useState(INTRO_CTXS[0]);
  const [found, setFound] = useState<Found[]>([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const mine = await supabase.from('conversation_members').select('conversation_id').eq('user_id', userId);
    if (mine.error) { setError(frError(mine.error)); return; }
    const ids = (mine.data ?? []).map(r => r.conversation_id as string);
    if (ids.length === 0) { setConvs([]); return; }
    
    const [cs, others] = await Promise.all([
      supabase.from('conversations').select('id,status,requester_id,expires_at,context').in('id', ids),
      supabase.from('conversation_members').select('conversation_id,user_id,profiles(display_name)').in('conversation_id', ids).neq('user_id', userId),
    ]);
    if (cs.error || others.error) { setError(frError(cs.error ?? others.error, '')); return; }
    const meta = new Map((cs.data ?? []).map(c => [c.id as string, c]));
    setConvs((others.data ?? []).map(o => {
      const c = meta.get(o.conversation_id as string);
      return {
        id: o.conversation_id as string, otherId: o.user_id as string,
        name: (o.profiles as unknown as { display_name: string } | null)?.display_name ?? 'Membre KOMYA',
        status: (c?.status as string) ?? 'active', requesterId: (c?.requester_id as string | null) ?? null,
        expiresAt: (c?.expires_at as string | null) ?? null, context: (c?.context as string | null) ?? null,
      };
    }));
  }, [userId]);
  useEffect(() => { void load(); }, [load]);

  async function find() {
    const term = search.trim().replace(/[%_]/g, '');
    if (!term) return;
    const { data, error: err } = await supabase.from('profiles').select('id,display_name').ilike('display_name', `%${term}%`).neq('id', userId).limit(8);
    if (err) setError(frError(err)); else setFound((data ?? []) as Found[]);
  }
  async function start(f: Found) {
    const { data, error: err } = await supabase.rpc('komya_start_conversation', { other: f.id, ctx: reason.trim() || null });
    if (err) { setError(frError(err)); return; }
    const cid = data as string;
    const { data: c } = await supabase.from('conversations').select('status,requester_id,expires_at,context').eq('id', cid).single();
    setOpen({ id: cid, otherId: f.id, name: f.display_name, status: (c?.status as string) ?? 'active', requesterId: (c?.requester_id as string | null) ?? userId,
      expiresAt: (c?.expires_at as string | null) ?? null, context: (c?.context as string | null) ?? null });
    setFound([]); setSearch(''); setReason(INTRO_CTXS[0]); void load();
  }
  async function respond(c: Conv, accept: boolean) {
    const { error: err } = await supabase.rpc('komya_respond_message_request', { cid: c.id, accept });
    if (err) setError(frError(err)); else void load();
  }

  if (open) return <Thread conv={open} userId={userId} onBack={() => { setOpen(null); void load(); onRead(); }} onChanged={() => void load()} onRead={onRead} />;

  const received = convs.filter(c => effective(c) === 'pending' && c.requesterId !== userId);
  const active = convs.filter(c => effective(c) === 'active');
  const sent = convs.filter(c => ['pending', 'expired'].includes(effective(c)) && c.requesterId === userId);
  return (
    <>
      <h2>Messages</h2>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="card">
        <b>Nouvelle conversation</b>
        <input aria-label="Nom du membre" placeholder="Rechercher un membre" value={search} onChange={e => setSearch(e.target.value)} />
        <select aria-label="Motif" value={reason} onChange={e => setReason(e.target.value)}>{INTRO_CTXS.map(c => <option key={c}>{c}</option>)}</select>
        <button className="secondary" onClick={() => void find()}>Rechercher</button>
        <p><small>Si vous partagez un réseau, la conversation démarre tout de suite. Sinon, le membre doit d’abord accepter votre demande (valable 7 jours).</small></p>
        {found.map(f => <p key={f.id}>{f.display_name} <button onClick={() => void start(f)}>Écrire</button></p>)}
      </div>
      {received.length > 0 && <h3>Demandes reçues</h3>}
      {received.map(c => (
        <div className="card" key={c.id}>
          <b>{c.name}</b>{c.context && <p><small>{c.context}</small></p>}
          <div className="row">
            <button onClick={() => setOpen(c)}>Lire</button>
            <button onClick={() => void respond(c, true)}>Accepter</button>
            <button className="secondary" onClick={() => void respond(c, false)}>Refuser</button>
          </div>
        </div>
      ))}
      <h3>Conversations</h3>
      {active.length === 0 && <p>Aucune conversation pour le moment.</p>}
      {active.map(c => <div className="card" key={c.id}><b>{c.name}</b> <button onClick={() => setOpen(c)}>Ouvrir</button></div>)}
      {sent.length > 0 && <h3>Demandes envoyées</h3>}
      {sent.map(c => (
        <div className="card" key={c.id}><b>{c.name}</b>{' '}
          <small>{effective(c) === 'expired' ? 'Expirée' : `En attente jusqu’au ${new Date(c.expiresAt ?? Date.now()).toLocaleDateString('fr-FR')}`}</small>{' '}
          <button className="secondary" onClick={() => setOpen(c)}>Ouvrir</button></div>
      ))}
    </>
  );
}
===== FICHIER : src/App.tsx =====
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
  const uid = session?.user.id;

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
    
    // CORRECTION ICI : On écoute '*' (tous les événements) au lieu de juste 'INSERT' 
    // pour capter le moment où un message passe en "lu"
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
        {/* CORRECTION ICI : on passe onRead à Messages */}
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
===== FICHIER : index.html =====
<!doctype html>
<html lang="fr">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/png" href="/icon-192.png" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    
    <!-- Titre et slogan -->
    <title>KOMYA - Le réseau des entrepreneurs qui avancent.</title>
    <meta name="description" content="Connecter · Partager · Développer" />
    
    <!-- Balises pour l'aperçu sur WhatsApp / Facebook / LinkedIn -->
    <meta property="og:title" content="KOMYA - Le réseau des entrepreneurs qui avancent." />
    <meta property="og:description" content="Connecter · Partager · Développer" />
    <meta property="og:image" content="https://komya.netlify.app/icon-512.png" />
    <meta property="og:url" content="https://komya.netlify.app/" />
    <meta property="og:type" content="website" />
    <meta name="twitter:card" content="summary_large_image" />
    
    <link rel="manifest" href="/manifest.webmanifest" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
===== FICHIER : src/lib/format.ts =====
export const POST_CATS = [
  'Questions et entraide',
  'Expériences entrepreneuriales',
  'Réussites et difficultés',
  'Opportunités et partenariats',
  'Conseils et pratiques',
  'Présentation d\'activité',
  'Interview'
];

export const INTRO_CTXS = [
  'On est dans le même secteur',
  'Je veux ton avis sur mon prix',
  'Je cherche un partenaire',
  'J\'ai une question sur ton activité'
];
===== FICHIER : src/components/PublicInterview.tsx =====
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { logoFull } from '../logos';

type PublicPost = { id: string; body: string; created_at: string; category: string; profiles: { display_name: string; avatar_url?: string | null } | null };

export default function PublicInterview({ id, onJoin }: { id: string; onJoin: () => void }) {
  const [post, setPost] = useState<PublicPost | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void supabase.from('posts')
      .select('id,body,created_at,category,profiles(display_name,avatar_url)')
      .eq('id', id)
      .single()
      .then(({ data, error: err }) => {
        if (err || !data || data.category !== 'Interview') {
          setError("Cette interview n'existe pas ou a été retirée.");
        } else {
          setPost(data as unknown as PublicPost);
        }
        setLoading(false);
      });
  }, [id]);

  if (loading) return <main className="auth"><p>Chargement de l'interview…</p></main>;

  if (error || !post) {
    return (
      <main className="auth">
        <img src={logoFull} alt="KOMYA" style={{ height: 40, marginBottom: 16 }} />
        <p className="error">{error}</p>
        <button onClick={onJoin}>Rejoindre KOMYA</button>
      </main>
    );
  }

  return (
    <main className="main" style={{ maxWidth: 600, margin: '0 auto', padding: 20 }}>
      <header style={{ marginBottom: 24, textAlign: 'center' }}>
        <img src={logoFull} alt="KOMYA" style={{ height: 48 }} />
        <p style={{ color: '#666', fontSize: '0.9em', marginTop: 8 }}>Le réseau des entrepreneurs qui avancent.</p>
      </header>

      <article className="card" style={{ padding: 24 }}>
        <small style={{ color: '#2563eb', fontWeight: 'bold' }}>INTERVIEW EXCLUSIVE</small>
        <h1 style={{ fontSize: '1.5em', marginTop: 8, marginBottom: 16 }}>{post.profiles?.display_name ?? 'Membre KOMYA'}</h1>
        <p style={{ whiteSpace: 'pre-wrap', lineHeight: 1.6, fontSize: '1.1em' }}>{post.body}</p>
        <small style={{ display: 'block', marginTop: 24, color: '#999' }}>
          Publié le {new Date(post.created_at).toLocaleDateString('fr-FR')}
        </small>
      </article>

      <div style={{ textAlign: 'center', marginTop: 32, padding: 24, backgroundColor: '#f0fdf4', borderRadius: 12 }}>
        <h3 style={{ marginBottom: 8 }}>Tu veux lire d'autres interviews ?</h3>
        <p style={{ marginBottom: 16, color: '#666' }}>Rejoins KOMYA gratuitement pour échanger avec les entrepreneurs et accéder à tout le réseau.</p>
        <button onClick={onJoin} style={{ padding: '12px 24px', fontSize: '1.1em' }}>Créer mon compte gratuit</button>
      </div>
    </main>
  );
}
===== FICHIER : src/App.tsx =====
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
import PublicInterview from './components/PublicInterview'; // NOUVEAU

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
  
  // NOUVEAU : Détection du lien d'interview public
  const [publicInterviewId, setPublicInterviewId] = useState<string | null>(null);
  
  const uid = session?.user.id;

  useEffect(() => {
    // Si l'URL contient ?interview=...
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

  // NOUVEAU : Si on a un ID d'interview public, on l'affiche sans vérifier la session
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
===== FICHIER : src/components/PostCard.tsx =====
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';
import ReportButton from './ReportButton';
import Attachments from './Attachments';
import Avatar from './Avatar';

export type Post = { id: string; category?: string; body: string; created_at: string; author_id: string; pinned?: boolean; profiles: { display_name: string; avatar_url?: string | null } | null };
type Comment = { id: string; body: string; created_at: string; author_id: string; profiles: { display_name: string } | null };
type Reaction = { user_id: string; reaction: string };

const REACTIONS: [string, string, string][] = [
  ['like', '❤️', 'J’aime'], 
  ['bravo', '👏', 'Bravo'], 
  ['idea', '💡', 'Inspirant'], 
  ['support', '🤝', 'Soutien']
];

const MAX_LENGTH = 250;

export default function PostCard({ post, userId, onDelete, canModerate = false }: { post: Post; userId: string; onDelete: (id: string) => void; canModerate?: boolean }) {
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [commentsCount, setCommentsCount] = useState(0);
  const [showReactions, setShowReactions] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [draft, setDraft] = useState('');
  const [pinned, setPinned] = useState(!!post.pinned);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function init() {
      const { data: rData } = await supabase.from('reactions').select('user_id,reaction').eq('post_id', post.id);
      if (isMounted && rData) setReactions(rData as Reaction[]);
      const { count } = await supabase.from('comments').select('*', { count: 'exact', head: true }).eq('post_id', post.id).is('deleted_at', null);
      if (isMounted) setCommentsCount(count || 0);
    }
    void init();
    return () => { isMounted = false; };
  }, [post.id]);

  async function loadComments() {
    const { data, error: err } = await supabase.from('comments').select('id,body,created_at,author_id,profiles(display_name)')
      .eq('post_id', post.id).is('deleted_at', null).order('created_at').limit(100);
    if (err) setError(frError(err)); 
    else { setComments((data ?? []) as unknown as Comment[]); setCommentsCount((data ?? []).length); }
  }

  async function react(kind: string) {
    setError('');
    const mine = reactions.find(r => r.user_id === userId);
    if (mine && mine.reaction === kind) {
      await supabase.from('reactions').delete().eq('post_id', post.id).eq('user_id', userId);
    } else {
      if (mine) await supabase.from('reactions').delete().eq('post_id', post.id).eq('user_id', userId);
      await supabase.from('reactions').insert({ post_id: post.id, user_id: userId, reaction: kind });
    }
    const { data } = await supabase.from('reactions').select('user_id,reaction').eq('post_id', post.id);
    setReactions((data ?? []) as Reaction[]);
    setShowReactions(false);
  }

  // CORRECTION ICI : Génère le bon lien selon la catégorie
  async function share() {
    const isInterview = post.category === 'Interview';
    const url = isInterview 
      ? `${window.location.origin}/?interview=${post.id}` 
      : `${window.location.origin}/?post=${post.id}`;

    const shareData = { 
      title: isInterview ? `Interview de ${post.profiles?.display_name ?? 'un entrepreneur'}` : 'Publication KOMYA', 
      text: post.body.substring(0, 100) + (post.body.length > 100 ? '...' : ''), 
      url: url 
    };
    
    if (navigator.share) {
      try { await navigator.share(shareData); } catch (err) { console.log('Partage annulé'); }
    } else {
      await navigator.clipboard.writeText(url);
      setCopied(true); setTimeout(() => setCopied(false), 2000);
    }
  }

  async function togglePin() {
    setError('');
    const next = !pinned; setPinned(next);
    const { error: err } = await supabase.rpc('komya_toggle_pin', { p_pid: post.id });
    if (err) { setPinned(!next); setError(frError(err)); }
  }

  async function addComment(e: FormEvent) {
    e.preventDefault();
    const { error: err } = await supabase.from('comments').insert({ post_id: post.id, author_id: userId, body: draft.trim() });
    if (err) setError(frError(err)); else { setDraft(''); void loadComments(); }
  }

  async function removeComment(id: string) {
    const { error: err } = await supabase.from('comments').update({ deleted_at: new Date().toISOString() }).eq('id', id);
    if (err) setError(frError(err)); else void loadComments();
  }

  const mine = reactions.find(r => r.user_id === userId)?.reaction;
  const totalReactions = reactions.length;
  const myReactionEmoji = REACTIONS.find(r => r[0] === mine)?.[1];
  const displayBody = isExpanded || post.body.length <= MAX_LENGTH ? post.body : post.body.slice(0, MAX_LENGTH) + '...';

  return (
    <article className="card">
      <p style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
        <Avatar name={post.profiles?.display_name ?? 'M'} url={post.profiles?.avatar_url} size={36} />
        <b>{post.profiles?.display_name ?? 'Membre KOMYA'}</b>
        {pinned && <small>📌 épinglé</small>}
      </p> 
      {post.category && <small>{post.category}</small>}
      <p style={{ whiteSpace: 'pre-wrap' }}>{displayBody}</p>
      {post.body.length > MAX_LENGTH && (
        <button onClick={() => setIsExpanded(!isExpanded)} style={{ background: 'none', border: 'none', color: '#2563eb', padding: 0, cursor: 'pointer', fontWeight: 'bold', marginBottom: 8, fontSize: '0.9em' }}>
          {isExpanded ? 'Lire moins' : 'Lire plus'}
        </button>
      )}
      <Attachments postId={post.id} />
      <div style={{ display: 'flex', gap: 12, fontSize: '0.8em', color: '#666', marginTop: 8 }}>
        <span>{new Date(post.created_at).toLocaleString('fr-FR')}</span>
        <span>💬 {commentsCount} commentaires</span>
      </div>
      <div className="row" style={{ marginTop: 8, position: 'relative' }}>
        <div style={{ position: 'relative' }}>
          <button className={mine ? '' : 'secondary'} onClick={() => setShowReactions(!showReactions)}>
            {mine ? `${myReactionEmoji} ${totalReactions}` : `👍 Réagir ${totalReactions || ''}`}
          </button>
          {showReactions && (
            <div style={{ position: 'absolute', bottom: '100%', left: 0, marginBottom: 8, background: 'white', border: '1px solid #ddd', borderRadius: 24, padding: '8px 12px', display: 'flex', gap: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.15)', zIndex: 10 }}>
              {REACTIONS.map(([k, emoji, label]) => (
                <button key={k} onClick={() => void react(k)} title={label} style={{ background: 'none', border: 'none', fontSize: 24, cursor: 'pointer', padding: 0 }}>{emoji}</button>
              ))}
            </div>
          )}
        </div>
        <button className="secondary" onClick={() => (comments ? setComments(null) : void loadComments())}>💬 Commenter</button>
        <button className="secondary" onClick={() => void share()}>{copied ? '✅ Copié !' : '🔗 Partager'}</button>
        {canModerate && <button className="secondary" onClick={() => void togglePin()}>{pinned ? 'Désépingler' : '📌 Épingler'}</button>}
        {(post.author_id === userId || canModerate)
          ? <button className="secondary" onClick={() => onDelete(post.id)}>Supprimer</button>
          : <ReportButton userId={userId} targetType="post" targetId={post.id} />}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {comments && (
        <div className="comments">
          {comments.length === 0 && <small>Aucun commentaire.</small>}
          {comments.map(c => (
            <p key={c.id}>
              <b>{c.profiles?.display_name ?? 'Membre KOMYA'}</b> : {c.body}{' '}
              {c.author_id === userId ? <button className="secondary" onClick={() => void removeComment(c.id)}>Supprimer</button> : <ReportButton userId={userId} targetType="comment" targetId={c.id} />}
            </p>
          ))}
          <form onSubmit={e => void addComment(e)}>
            <input aria-label="Votre commentaire" placeholder="Votre commentaire" maxLength={2000} value={draft} onChange={e => setDraft(e.target.value)} />
            <button disabled={!draft.trim()}>Commenter</button>
          </form>
        </div>
      )}
    </article>
  );
}
===== FICHIER : src/App.tsx =====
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
===== FICHIER : src/theme.css =====
@media (prefers-color-scheme: dark) {
  :root {
    filter: invert(1) hue-rotate(180deg);
    background-color: #121212 !important;
  }
  img, video, iframe, .logo {
    filter: invert(1) hue-rotate(180deg);
  }
}
===== FICHIER : src/theme.css =====
@media (prefers-color-scheme: dark) {
  :root {
    filter: invert(1) hue-rotate(180deg);
    background-color: #121212 !important;
  }
  img, video, iframe, .logo {
    filter: invert(1) hue-rotate(180deg);
  }
}
===== FICHIER : src/App.tsx =====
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
  const [publicInterviewId, setPublicInterviewId] = useState<string | null>(null);
  const uid = session?.user.id;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const interviewId = params.get('interview');
    if (interviewId) setPublicInterviewId(interviewId);
  }, []);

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
===== FICHIER : src/lib/format.ts =====
export const POST_CATS = [
  'Questions et entraide',
  'Expériences entrepreneuriales',
  'Réussites et difficultés',
  'Opportunités et partenariats',
  'Conseils et pratiques',
  'Présentation d\'activité',
  'Interview'
];

export const INTRO_CTXS = [
  'On est dans le même secteur',
  'Je veux ton avis sur mon prix',
  'Je cherche un partenaire',
  'J\'ai une question sur ton activité'
];

export const GROUP_CATS = ['Général', 'Projets', 'Questions', 'Annonces'];
export const CONTROL = ['Public', 'Privé'];
export const DELIVERY = ['En ligne', 'Présentiel', 'Mixte'];
export const KINDS = ['Formation', 'Outil', 'Service', 'Modèle'];
export const RES_CATS = ['Business', 'Marketing', 'Finance', 'Juridique', 'Tech'];

export const BADGES = [
  { min: 0, label: 'Débutant' },
  { min: 50, label: 'Apprenti' },
  { min: 100, label: 'Confirmé' },
  { min: 200, label: 'Expert' },
  { min: 500, label: 'Maître' },
];

export function stars(avg: number): string {
  const full = Math.floor(avg);
  const half = avg % 1 >= 0.5 ? 1 : 0;
  return '★'.repeat(full) + (half ? '½' : '') + '☆'.repeat(5 - full - half);
}
===== FICHIER : src/lib/format.ts =====
export const POST_CATS = [
  'Questions et entraide',
  'Expériences entrepreneuriales',
  'Réussites et difficultés',
  'Opportunités et partenariats',
  'Conseils et pratiques',
  'Présentation d\'activité',
  'Interview'
];

export const INTRO_CTXS = [
  'On est dans le même secteur',
  'Je veux ton avis sur mon prix',
  'Je cherche un partenaire',
  'J\'ai une question sur ton activité'
];

export const GROUP_CATS = ['Général', 'Projets', 'Questions', 'Annonces'];
export const CONTROL = ['Public', 'Privé'];
export const DELIVERY = ['En ligne', 'Présentiel', 'Mixte'];
export const KINDS = ['Formation', 'Outil', 'Service', 'Modèle'];
export const RES_CATS = ['Business', 'Marketing', 'Finance', 'Juridique', 'Tech'];

export const BADGES = [
  { min: 0, label: 'Débutant' },
  { min: 50, label: 'Apprenti' },
  { min: 100, label: 'Confirmé' },
  { min: 200, label: 'Expert' },
  { min: 500, label: 'Maître' },
];

export function stars(avg: number | null | undefined): string {
  if (avg === null || avg === undefined || isNaN(avg)) {
    return '☆☆☆☆☆';
  }
  const full = Math.floor(avg);
  const half = avg % 1 >= 0.5 ? 1 : 0;
  return '★'.repeat(full) + (half ? '½' : '') + '☆'.repeat(5 - full - half);
}
===== FICHIER : src/components/Resources.tsx =====
import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';
import { callFn } from '../lib/functions';
import { KINDS, RES_CATS, stars } from '../lib/format';

type Resource = { id: string; title: string; description: string; kind: string; category: string; price: number | null; rating_avg: number | null; rating_count: number; provider_id: string; profiles: { display_name: string } | null };

export default function Resources({ userId, initialResource, onClearInitial }: { userId: string; initialResource: string | null; onClearInitial: () => void; startOn?: 'provider' | null }) {
  const [items, setItems] = useState<Resource[]>([]);
  const [error, setError] = useState('');
  
  // Formulaire
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [kind, setKind] = useState(KINDS[0]);
  const [cat, setCat] = useState(RES_CATS[0]);
  const [price, setPrice] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from('resources')
      .select('id,title,description,kind,category,price,rating_avg,rating_count,provider_id,profiles(display_name)')
      .order('created_at', { ascending: false });
    if (err) setError(frError(err)); else setItems((data ?? []) as unknown as Resource[]);
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function publish(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true); setError('');
    
    // 1. Upload du fichier
    let filePath = null;
    if (file) {
      const ext = file.name.split('.').pop();
      const path = `${userId}/${Date.now()}.${ext}`;
      const up = await supabase.storage.from('resources').upload(path, file);
      if (up.error) { setError(frError(up.error)); setBusy(false); return; }
      filePath = path;
    }

    // 2. Création de la ressource
    const { error: err } = await supabase.from('resources').insert({
      title: title.trim(),
      description: desc.trim(),
      kind, category: cat,
      price: price ? parseFloat(price) : null,
      provider_id: userId,
      file_path: filePath
    });
    
    if (err) setError(frError(err)); 
    else { 
      setTitle(''); setDesc(''); setPrice(''); setFile(null); 
      void load(); 
    }
    setBusy(false);
  }

  if (initialResource) return null;

  const mine = items.filter(i => i.provider_id === userId);
  const others = items.filter(i => i.provider_id !== userId);

  return (
    <>
      <h2>Ressources</h2>
      {error && <p className="error" role="alert">{error}</p>}
      
      <div className="card">
        <b>Publier une ressource</b>
        <p><small>Proposez vos outils, formations ou services à la communauté.</small></p>
        <form onSubmit={e => void publish(e)}>
          <input placeholder="Titre de la ressource" value={title} onChange={e => setTitle(e.target.value)} required />
          <textarea placeholder="Description (ce que ça contient, à qui ça sert...)" value={desc} onChange={e => setDesc(e.target.value)} rows={3} />
          
          <div style={{ display: 'flex', gap: 10, margin: '10px 0' }}>
            <select value={kind} onChange={e => setKind(e.target.value)}>{KINDS.map(k => <option key={k}>{k}</option>)}</select>
            <select value={cat} onChange={e => setCat(e.target.value)}>{RES_CATS.map(c => <option key={c}>{c}</option>)}</select>
          </div>
          
          <input type="number" placeholder="Prix en FCFA (laisser vide si gratuit)" value={price} onChange={e => setPrice(e.target.value)} />
          
          {/* CORRECTION ICI : accepte TOUS les formats utiles (Docs, Archives, Images) */}
          <div style={{ margin: '15px 0', padding: 10, border: '1px dashed #ccc', borderRadius: 8 }}>
            <label style={{ display: 'block', marginBottom: 5 }}>Ajouter un fichier (PDF, Excel, Word, ZIP, Image...)</label>
            <input type="file" accept=".pdf,.xlsx,.xls,.docx,.doc,.pptx,.ppt,.txt,.csv,.zip,.rar,.7z,.jpg,.jpeg,.png,.webp" onChange={e => setFile(e.target.files?.[0] || null)} />
            {file && <p><small>Fichier sélectionné : {file.name}</small></p>}
          </div>

          <button disabled={!title.trim() || busy}>{busy ? 'Publication...' : 'Publier la ressource'}</button>
        </form>
      </div>

      {/* Liste des ressources */}
      {mine.length > 0 && <h3>Mes ressources</h3>}
      {mine.map(r => (
        <div className="card" key={r.id}>
          <b>{r.title}</b> <small>({r.kind})</small>
          <p>{r.description}</p>
          <p>{r.price ? `${r.price} FCFA` : 'Gratuit'} · {stars(r.rating_avg)} ({r.rating_count} avis)</p>
        </div>
      ))}

      <h3>Communauté</h3>
      {others.map(r => (
        <div className="card" key={r.id}>
          <b>{r.title}</b> par {r.profiles?.display_name ?? 'KOMYA'}
          <p>{r.description}</p>
          <p>{r.price ? `${r.price} FCFA` : 'Gratuit'} · {stars(r.rating_avg)} ({r.rating_count} avis)</p>
        </div>
      ))}
    </>
  );
}
===== FICHIER : src/components/Attachments.tsx =====
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

type Attachment = { id: string; file_path: string; name: string; type: string; url: string };

export default function Attachments({ postId }: { postId: string }) {
  const [files, setFiles] = useState<Attachment[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      const { data, error: err } = await supabase.from('post_attachments').select('*').eq('post_id', postId);
      if (err) { setError(err.message); return; }
      
      const withUrls = await Promise.all((data || []).map(async (f) => {
        const { data: urlData } = supabase.storage.from('post-media').getPublicUrl(f.file_path);
        return { ...f, url: urlData.publicUrl };
      }));
      setFiles(withUrls);
    }
    void load();
  }, [postId]);

  if (error || files.length === 0) return null;

  const images = files.filter(f => f.type.startsWith('image/'));
  const docs = files.filter(f => !f.type.startsWith('image/'));

  return (
    <div style={{ marginTop: 8, marginBottom: 8 }}>
      {/* GALERIE D'IMAGES */}
      {images.length > 0 && (
        <div style={{ 
          display: 'grid', 
          gap: 4, 
          gridTemplateColumns: images.length === 1 ? '1fr' : '1fr 1fr',
          borderRadius: 8,
          overflow: 'hidden'
        }}>
          {images.slice(0, 4).map((img, i) => (
            <div key={img.id} style={{ position: 'relative', aspectRatio: images.length === 1 ? 'auto' : '1/1', maxHeight: images.length === 1 ? 400 : 'none' }}>
              <img src={img.url} alt={img.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              {/* Bouton +X si plus de 4 images */}
              {i === 3 && images.length > 4 && (
                <div style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: 24, fontWeight: 'bold' }}>
                  +{images.length - 4}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* DOCUMENTS */}
      {docs.map(f => (
        <a key={f.id} href={f.url} target="_blank" rel="noreferrer" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 12, backgroundColor: '#f3f4f6', borderRadius: 8, marginTop: 8, textDecoration: 'none', color: '#111827' }}>
          📎 <span style={{ fontWeight: 'bold' }}>{f.name}</span>
        </a>
      ))}
    </div>
  );
}
===== FICHIER : src/components/PostCard.tsx =====
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';
import ReportButton from './ReportButton';
import Attachments from './Attachments';
import Avatar from './Avatar';

export type Post = { id: string; category?: string; body: string; created_at: string; author_id: string; pinned?: boolean; profiles: { display_name: string; avatar_url?: string | null } | null };
type Comment = { id: string; body: string; created_at: string; author_id: string; parent_id: string | null; profiles: { display_name: string } | null };
type Reaction = { user_id: string; reaction: string };

const REACTIONS: [string, string, string][] = [
  ['like', '❤️', 'J’aime'], 
  ['bravo', '👏', 'Bravo'], 
  ['idea', '💡', 'Inspirant'], 
  ['support', '🤝', 'Soutien']
];

const QUICK_EMOJIS = ['👍', '👎', '❤️', '😂', '🙏', '🔥', '💡'];
const MAX_LENGTH = 250;

export default function PostCard({ post, userId, onDelete, canModerate = false }: { post: Post; userId: string; onDelete: (id: string) => void; canModerate?: boolean }) {
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [commentsCount, setCommentsCount] = useState(0);
  const [showReactions, setShowReactions] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<Comment | null>(null); // NOUVEAU
  const [pinned, setPinned] = useState(!!post.pinned);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function init() {
      const { data: rData } = await supabase.from('reactions').select('user_id,reaction').eq('post_id', post.id);
      if (isMounted && rData) setReactions(rData as Reaction[]);
      const { count } = await supabase.from('comments').select('*', { count: 'exact', head: true }).eq('post_id', post.id).is('deleted_at', null);
      if (isMounted) setCommentsCount(count || 0);
    }
    void init();
    return () => { isMounted = false; };
  }, [post.id]);

  async function loadComments() {
    // On récupère aussi parent_id
    const { data, error: err } = await supabase.from('comments').select('id,body,created_at,author_id,parent_id,profiles(display_name)')
      .eq('post_id', post.id).is('deleted_at', null).order('created_at').limit(200);
    if (err) setError(frError(err)); 
    else { 
      setComments((data ?? []) as unknown as Comment[]); 
      setCommentsCount((data ?? []).length); 
    }
  }

  async function react(kind: string) {
    setError('');
    const mine = reactions.find(r => r.user_id === userId);
    if (mine && mine.reaction === kind) {
      await supabase.from('reactions').delete().eq('post_id', post.id).eq('user_id', userId);
    } else {
      if (mine) await supabase.from('reactions').delete().eq('post_id', post.id).eq('user_id', userId);
      await supabase.from('reactions').insert({ post_id: post.id, user_id: userId, reaction: kind });
    }
    const { data } = await supabase.from('reactions').select('user_id,reaction').eq('post_id', post.id);
    setReactions((data ?? []) as Reaction[]);
    setShowReactions(false);
  }

  async function share() {
    const isInterview = post.category === 'Interview';
    const url = isInterview ? `${window.location.origin}/?interview=${post.id}` : `${window.location.origin}/?post=${post.id}`;
    const shareData = { title: isInterview ? `Interview de ${post.profiles?.display_name ?? 'un entrepreneur'}` : 'Publication KOMYA', text: post.body.substring(0, 100) + (post.body.length > 100 ? '...' : ''), url: url };
    
    if (navigator.share) {
      try { await navigator.share(shareData); } catch (err) { console.log('Partage annulé'); }
    } else {
      await navigator.clipboard.writeText(url);
      setCopied(true); setTimeout(() => setCopied(false), 2000);
    }
  }

  async function togglePin() {
    setError('');
    const next = !pinned; setPinned(next);
    const { error: err } = await supabase.rpc('komya_toggle_pin', { p_pid: post.id });
    if (err) { setPinned(!next); setError(frError(err)); }
  }

  async function addComment(e: FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return;
    // On ajoute parent_id s'il y a une réponse en cours
    const { error: err } = await supabase.from('comments').insert({ 
      post_id: post.id, 
      author_id: userId, 
      body: draft.trim(),
      parent_id: replyTo ? replyTo.id : null 
    });
    if (err) setError(frError(err)); 
    else { setDraft(''); setReplyTo(null); void loadComments(); }
  }

  async function removeComment(id: string) {
    const { error: err } = await supabase.from('comments').update({ deleted_at: new Date().toISOString() }).eq('id', id);
    if (err) setError(frError(err)); else void loadComments();
  }

  const mine = reactions.find(r => r.user_id === userId)?.reaction;
  const totalReactions = reactions.length;
  const myReactionEmoji = REACTIONS.find(r => r[0] === mine)?.[1];
  const displayBody = isExpanded || post.body.length <= MAX_LENGTH ? post.body : post.body.slice(0, MAX_LENGTH) + '...';

  // Organisation des commentaires parents et enfants
  const parents = comments?.filter(c => !c.parent_id) || [];
  const getReplies = (parentId: string) => comments?.filter(c => c.parent_id === parentId) || [];

  return (
    <article className="card">
      <p style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
        <Avatar name={post.profiles?.display_name ?? 'M'} url={post.profiles?.avatar_url} size={36} />
        <b>{post.profiles?.display_name ?? 'Membre KOMYA'}</b>
        {pinned && <small>📌 épinglé</small>}
      </p> 
      {post.category && <small>{post.category}</small>}
      <p style={{ whiteSpace: 'pre-wrap' }}>{displayBody}</p>
      {post.body.length > MAX_LENGTH && (
        <button onClick={() => setIsExpanded(!isExpanded)} style={{ background: 'none', border: 'none', color: '#2563eb', padding: 0, cursor: 'pointer', fontWeight: 'bold', marginBottom: 8, fontSize: '0.9em' }}>
          {isExpanded ? 'Lire moins' : 'Lire plus'}
        </button>
      )}
      <Attachments postId={post.id} />
      
      <div style={{ display: 'flex', gap: 12, fontSize: '0.8em', color: '#666', marginTop: 8 }}>
        <span>{new Date(post.created_at).toLocaleString('fr-FR')}</span>
        <span>💬 {commentsCount} commentaires</span>
      </div>
      
      <div className="row" style={{ marginTop: 8, position: 'relative' }}>
        <div style={{ position: 'relative' }}>
          <button className={mine ? '' : 'secondary'} onClick={() => setShowReactions(!showReactions)}>
            {mine ? `${myReactionEmoji} ${totalReactions}` : `👍 Réagir ${totalReactions || ''}`}
          </button>
          {showReactions && (
            <div style={{ position: 'absolute', bottom: '100%', left: 0, marginBottom: 8, background: 'white', border: '1px solid #ddd', borderRadius: 24, padding: '8px 12px', display: 'flex', gap: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.15)', zIndex: 10 }}>
              {REACTIONS.map(([k, emoji, label]) => (
                <button key={k} onClick={() => void react(k)} title={label} style={{ background: 'none', border: 'none', fontSize: 24, cursor: 'pointer', padding: 0 }}>{emoji}</button>
              ))}
            </div>
          )}
        </div>
        <button className="secondary" onClick={() => (comments ? setComments(null) : void loadComments())}>💬 Commenter</button>
        <button className="secondary" onClick={() => void share()}>{copied ? '✅ Copié !' : '🔗 Partager'}</button>
        {canModerate && <button className="secondary" onClick={() => void togglePin()}>{pinned ? 'Désépingler' : '📌 Épingler'}</button>}
        {(post.author_id === userId || canModerate)
          ? <button className="secondary" onClick={() => onDelete(post.id)}>Supprimer</button>
          : <ReportButton userId={userId} targetType="post" targetId={post.id} />}
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      
      {comments && (
        <div className="comments" style={{ marginTop: 16 }}>
          {parents.length === 0 && <small>Aucun commentaire.</small>}
          
          {parents.map(parent => (
            <div key={parent.id} style={{ marginBottom: 16 }}>
              {/* Commentaire principal */}
              <p style={{ margin: 0 }}>
                <b>{parent.profiles?.display_name ?? 'Membre KOMYA'}</b> : {parent.body}
              </p>
              <div style={{ display: 'flex', gap: 8, fontSize: '0.8em', marginTop: 4 }}>
                <button onClick={() => setReplyTo(parent)} style={{ background: 'none', border: 'none', color: '#666', padding: 0, cursor: 'pointer' }}>Répondre</button>
                {parent.author_id === userId && <button onClick={() => void removeComment(parent.id)} style={{ background: 'none', border: 'none', color: '#e74c3c', padding: 0, cursor: 'pointer' }}>Supprimer</button>}
                {parent.author_id !== userId && <ReportButton userId={userId} targetType="comment" targetId={parent.id} />}
              </div>

              {/* Réponses imbriquées */}
              <div style={{ marginLeft: 24, marginTop: 8, borderLeft: '2px solid #eee', paddingLeft: 12 }}>
                {getReplies(parent.id).map(reply => (
                  <div key={reply.id} style={{ marginBottom: 8 }}>
                    <p style={{ margin: 0 }}>
                      <b>{reply.profiles?.display_name ?? 'Membre'}</b> : {reply.body}
                    </p>
                    <div style={{ display: 'flex', gap: 8, fontSize: '0.8em', marginTop: 2 }}>
                      {reply.author_id === userId && <button onClick={() => void removeComment(reply.id)} style={{ background: 'none', border: 'none', color: '#e74c3c', padding: 0, cursor: 'pointer' }}>Supprimer</button>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}

          {/* Formulaire d'ajout avec Emojis rapides */}
          <div style={{ marginTop: 16, backgroundColor: '#f9f9f9', padding: 12, borderRadius: 8 }}>
            {replyTo && (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: '0.9em', color: '#2563eb' }}>
                <span>Réponse à <b>{replyTo.profiles?.display_name}</b></span>
                <button onClick={() => setReplyTo(null)} style={{ background: 'none', border: 'none', color: '#e74c3c', cursor: 'pointer' }}>Annuler</button>
              </div>
            )}
            
            <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
              {QUICK_EMOJIS.map(emoji => (
                <button key={emoji} type="button" onClick={() => setDraft(d => d + emoji)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', padding: 0 }}>
                  {emoji}
                </button>
              ))}
            </div>

            <form onSubmit={e => void addComment(e)} style={{ display: 'flex', gap: 8 }}>
              <input 
                aria-label="Votre commentaire" 
                placeholder={replyTo ? "Votre réponse..." : "Votre commentaire..."} 
                maxLength={2000} 
                value={draft} 
                onChange={e => setDraft(e.target.value)} 
                style={{ flex: 1 }}
              />
              <button disabled={!draft.trim()}>Envoyer</button>
            </form>
          </div>
        </div>
      )}
    </article>
  );
}
===== FICHIER : src/components/Resources.tsx =====
import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';
import { KINDS, RES_CATS, stars } from '../lib/format';

type Resource = { id: string; title: string; description: string; kind: string; category: string; price: number | null; rating_avg: number | null; rating_count: number; provider_id: string; profiles: { display_name: string } | null };

export default function Resources({ userId, initialResource, onClearInitial }: { userId: string; initialResource: string | null; onClearInitial: () => void; startOn?: 'provider' | null }) {
  const [items, setItems] = useState<Resource[]>([]);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  
  // Formulaire
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [kind, setKind] = useState(KINDS[0]);
  const [cat, setCat] = useState(RES_CATS[0]);
  const [price, setPrice] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from('resources')
      .select('id,title,description,kind,category,price,rating_avg,rating_count,provider_id,profiles(display_name)')
      .order('created_at', { ascending: false });
    if (err) setError(frError(err)); else setItems((data ?? []) as unknown as Resource[]);
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function publish(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true); setError('');
    
    let filePath = null;
    if (file) {
      const ext = file.name.split('.').pop();
      const path = `${userId}/${Date.now()}.${ext}`;
      const up = await supabase.storage.from('resources').upload(path, file);
      if (up.error) { setError(frError(up.error)); setBusy(false); return; }
      filePath = path;
    }

    const { error: err } = await supabase.from('resources').insert({
      title: title.trim(),
      description: desc.trim(),
      kind, category: cat,
      price: price ? parseFloat(price) : null,
      provider_id: userId,
      file_path: filePath
    });
    
    if (err) setError(frError(err)); 
    else { setTitle(''); setDesc(''); setPrice(''); setFile(null); void load(); }
    setBusy(false);
  }

  // NOUVEAU : Partager en externe
  async function shareExternal(r: Resource) {
    const url = `${window.location.origin}/?resource=${r.id}`;
    const shareData = { title: r.title, text: r.description.substring(0, 100), url };
    if (navigator.share) { try { await navigator.share(shareData); } catch {} } 
    else { await navigator.clipboard.writeText(url); setInfo('Lien copié !'); setTimeout(() => setInfo(''), 2000); }
  }

  // NOUVEAU : Partager sur le fil d'actualité
  async function shareInternal(r: Resource) {
    setBusy(true); setInfo('');
    const body = `📚 Nouvelle ressource partagée : ${r.title}\n\n${r.description}\n\n👉 Retrouve-la dans l'onglet Ressources !`;
    const { error: err } = await supabase.from('posts').insert({ body, author_id: userId, category: 'Opportunités et partenariats' });
    if (err) setError(frError(err)); else setInfo('Ressource partagée sur l\'accueil !');
    setBusy(false);
    setTimeout(() => setInfo(''), 3000);
  }

  if (initialResource) return null;

  const mine = items.filter(i => i.provider_id === userId);
  const others = items.filter(i => i.provider_id !== userId);

  return (
    <>
      <h2>Ressources</h2>
      {error && <p className="error" role="alert">{error}</p>}
      {info && <p style={{ color: '#10b981', fontWeight: 'bold' }}>{info}</p>}
      
      <div className="card">
        <b>Publier une ressource</b>
        <p><small>Proposez vos outils, formations ou services à la communauté.</small></p>
        <form onSubmit={e => void publish(e)}>
          <input placeholder="Titre de la ressource" value={title} onChange={e => setTitle(e.target.value)} required />
          <textarea placeholder="Description..." value={desc} onChange={e => setDesc(e.target.value)} rows={3} />
          <div style={{ display: 'flex', gap: 10, margin: '10px 0' }}>
            <select value={kind} onChange={e => setKind(e.target.value)}>{KINDS.map(k => <option key={k}>{k}</option>)}</select>
            <select value={cat} onChange={e => setCat(e.target.value)}>{RES_CATS.map(c => <option key={c}>{c}</option>)}</select>
          </div>
          <input type="number" placeholder="Prix en FCFA (vide = gratuit)" value={price} onChange={e => setPrice(e.target.value)} />
          <div style={{ margin: '15px 0', padding: 10, border: '1px dashed #ccc', borderRadius: 8 }}>
            <input type="file" accept=".pdf,.xlsx,.xls,.docx,.doc,.pptx,.ppt,.txt,.csv,.zip,.rar,.7z,.jpg,.jpeg,.png,.webp" onChange={e => setFile(e.target.files?.[0] || null)} />
          </div>
          <button disabled={!title.trim() || busy}>{busy ? 'Publication...' : 'Publier la ressource'}</button>
        </form>
      </div>

      {mine.length > 0 && <h3>Mes ressources</h3>}
      {mine.map(r => (
        <div className="card" key={r.id}>
          <b>{r.title}</b> <small>({r.kind})</small>
          <p>{r.description}</p>
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button className="secondary" onClick={() => void shareExternal(r)}>🔗 Partager</button>
            <button className="secondary" onClick={() => void shareInternal(r)}>📢 Publier sur l'accueil</button>
          </div>
        </div>
      ))}

      <h3>Communauté</h3>
      {others.map(r => (
        <div className="card" key={r.id}>
          <b>{r.title}</b> par {r.profiles?.display_name ?? 'KOMYA'}
          <p>{r.description}</p>
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button className="secondary" onClick={() => void shareExternal(r)}>🔗 Partager</button>
            <button className="secondary" onClick={() => void shareInternal(r)}>📢 Publier sur l'accueil</button>
          </div>
        </div>
      ))}
    </>
  );
}
===== FICHIER : src/components/Resources.tsx =====
import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';
import { KINDS, RES_CATS } from '../lib/format';

type Resource = { id: string; title: string; description: string; kind: string; category: string; price: number | null; rating_avg: number | null; rating_count: number; provider_id: string; profiles: { display_name: string } | null };

export default function Resources({ userId, initialResource }: { userId: string; initialResource: string | null }) {
  const [items, setItems] = useState<Resource[]>([]);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [kind, setKind] = useState(KINDS[0]);
  const [cat, setCat] = useState(RES_CATS[0]);
  const [price, setPrice] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from('resources')
      .select('id,title,description,kind,category,price,rating_avg,rating_count,provider_id,profiles(display_name)')
      .order('created_at', { ascending: false });
    if (err) setError(frError(err)); else setItems((data ?? []) as unknown as Resource[]);
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function publish(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true); setError('');
    
    let filePath = null;
    if (file) {
      const ext = file.name.split('.').pop();
      const path = `${userId}/${Date.now()}.${ext}`;
      const up = await supabase.storage.from('resources').upload(path, file);
      if (up.error) { setError(frError(up.error)); setBusy(false); return; }
      filePath = path;
    }

    const { error: err } = await supabase.from('resources').insert({
      title: title.trim(), description: desc.trim(), kind, category: cat, price: price ? parseFloat(price) : null, provider_id: userId, file_path: filePath
    });
    
    if (err) setError(frError(err)); 
    else { setTitle(''); setDesc(''); setPrice(''); setFile(null); void load(); }
    setBusy(false);
  }

  async function shareExternal(r: Resource) {
    const url = `${window.location.origin}/?resource=${r.id}`;
    const shareData = { title: r.title, text: r.description.substring(0, 100), url };
    if (navigator.share) { try { await navigator.share(shareData); } catch {} } 
    else { await navigator.clipboard.writeText(url); setInfo('Lien copié !'); setTimeout(() => setInfo(''), 2000); }
  }

  async function shareInternal(r: Resource) {
    setBusy(true); setInfo('');
    const body = `📚 Nouvelle ressource partagée : ${r.title}\n\n${r.description}\n\n👉 Retrouve-la dans l'onglet Ressources !`;
    const { error: err } = await supabase.from('posts').insert({ body, author_id: userId, category: 'Opportunités et partenariats' });
    if (err) setError(frError(err)); else setInfo('Ressource partagée sur l\'accueil !');
    setBusy(false); setTimeout(() => setInfo(''), 3000);
  }

  if (initialResource) return null;

  const mine = items.filter(i => i.provider_id === userId);
  const others = items.filter(i => i.provider_id !== userId);

  return (
    <>
      <h2>Ressources</h2>
      {error && <p className="error" role="alert">{error}</p>}
      {info && <p style={{ color: '#10b981', fontWeight: 'bold' }}>{info}</p>}
      
      <div className="card">
        <b>Publier une ressource</b>
        <form onSubmit={e => void publish(e)}>
          <input placeholder="Titre de la ressource" value={title} onChange={e => setTitle(e.target.value)} required />
          <textarea placeholder="Description..." value={desc} onChange={e => setDesc(e.target.value)} rows={3} />
          <div style={{ display: 'flex', gap: 10, margin: '10px 0' }}>
            <select value={kind} onChange={e => setKind(e.target.value)}>{KINDS.map(k => <option key={k}>{k}</option>)}</select>
            <select value={cat} onChange={e => setCat(e.target.value)}>{RES_CATS.map(c => <option key={c}>{c}</option>)}</select>
          </div>
          <input type="number" placeholder="Prix en FCFA (vide = gratuit)" value={price} onChange={e => setPrice(e.target.value)} />
          <div style={{ margin: '15px 0', padding: 10, border: '1px dashed #ccc', borderRadius: 8 }}>
            <input type="file" accept=".pdf,.xlsx,.xls,.docx,.doc,.pptx,.ppt,.txt,.csv,.zip,.rar,.7z,.jpg,.jpeg,.png,.webp" onChange={e => setFile(e.target.files?.[0] || null)} />
          </div>
          <button disabled={!title.trim() || busy}>{busy ? 'Publication...' : 'Publier la ressource'}</button>
        </form>
      </div>

      {mine.length > 0 && <h3>Mes ressources</h3>}
      {mine.map(r => (
        <div className="card" key={r.id}>
          <b>{r.title}</b> <small>({r.kind})</small>
          <p>{r.description}</p>
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button className="secondary" onClick={() => void shareExternal(r)}>🔗 Partager</button>
            <button className="secondary" onClick={() => void shareInternal(r)}>📢 Publier sur l'accueil</button>
          </div>
        </div>
      ))}

      <h3>Communauté</h3>
      {others.map(r => (
        <div className="card" key={r.id}>
          <b>{r.title}</b> par {r.profiles?.display_name ?? 'KOMYA'}
          <p>{r.description}</p>
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button className="secondary" onClick={() => void shareExternal(r)}>🔗 Partager</button>
            <button className="secondary" onClick={() => void shareInternal(r)}>📢 Publier sur l'accueil</button>
          </div>
        </div>
      ))}
    </>
  );
}
===== FICHIER : src/components/Resources.tsx =====
import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';
import { KINDS, RES_CATS } from '../lib/format';

type Resource = { id: string; title: string; description: string; kind: string; category: string; price: number | null; rating_avg: number | null; rating_count: number; provider_id: string; profiles: { display_name: string } | null };

// CORRECTION 1 : On ajoute startOn et onClearInitial dans les props
export default function Resources({ userId, initialResource, startOn, onClearInitial }: { userId: string; initialResource: string | null; startOn?: 'provider' | null; onClearInitial?: () => void }) {
  const [items, setItems] = useState<Resource[]>([]);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [kind, setKind] = useState(KINDS[0]);
  const [cat, setCat] = useState(RES_CATS[0]);
  const [price, setPrice] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from('resources')
      .select('id,title,description,kind,category,price,rating_avg,rating_count,provider_id,profiles(display_name)')
      .order('created_at', { ascending: false });
    if (err) setError(frError(err)); else setItems((data ?? []) as unknown as Resource[]);
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function publish(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true); setError('');
    
    // CORRECTION 2 : On précise que filePath peut être un texte ou null
    let filePath: string | null = null;
    if (file) {
      const ext = file.name.split('.').pop();
      const path = `${userId}/${Date.now()}.${ext}`;
      const up = await supabase.storage.from('resources').upload(path, file);
      if (up.error) { setError(frError(up.error)); setBusy(false); return; }
      filePath = path;
    }

    const { error: err } = await supabase.from('resources').insert({
      title: title.trim(), description: desc.trim(), kind, category: cat, price: price ? parseFloat(price) : null, provider_id: userId, file_path: filePath
    });
    
    if (err) setError(frError(err)); 
    else { setTitle(''); setDesc(''); setPrice(''); setFile(null); void load(); }
    setBusy(false);
  }

  async function shareExternal(r: Resource) {
    const url = `${window.location.origin}/?resource=${r.id}`;
    const shareData = { title: r.title, text: r.description.substring(0, 100), url };
    if (navigator.share) { try { await navigator.share(shareData); } catch {} } 
    else { await navigator.clipboard.writeText(url); setInfo('Lien copié !'); setTimeout(() => setInfo(''), 2000); }
  }

  async function shareInternal(r: Resource) {
    setBusy(true); setInfo('');
    const body = `📚 Nouvelle ressource partagée : ${r.title}\n\n${r.description}\n\n👉 Retrouve-la dans l'onglet Ressources !`;
    const { error: err } = await supabase.from('posts').insert({ body, author_id: userId, category: 'Opportunités et partenariats' });
    if (err) setError(frError(err)); else setInfo('Ressource partagée sur l\'accueil !');
    setBusy(false); setTimeout(() => setInfo(''), 3000);
  }

  if (initialResource) return null;

  const mine = items.filter(i => i.provider_id === userId);
  const others = items.filter(i => i.provider_id !== userId);

  return (
    <>
      <h2>Ressources</h2>
      {error && <p className="error" role="alert">{error}</p>}
      {info && <p style={{ color: '#10b981', fontWeight: 'bold' }}>{info}</p>}
      
      <div className="card">
        <b>Publier une ressource</b>
        <form onSubmit={e => void publish(e)}>
          <input placeholder="Titre de la ressource" value={title} onChange={e => setTitle(e.target.value)} required />
          <textarea placeholder="Description..." value={desc} onChange={e => setDesc(e.target.value)} rows={3} />
          <div style={{ display: 'flex', gap: 10, margin: '10px 0' }}>
            <select value={kind} onChange={e => setKind(e.target.value)}>{KINDS.map(k => <option key={k}>{k}</option>)}</select>
            <select value={cat} onChange={e => setCat(e.target.value)}>{RES_CATS.map(c => <option key={c}>{c}</option>)}</select>
          </div>
          <input type="number" placeholder="Prix en FCFA (vide = gratuit)" value={price} onChange={e => setPrice(e.target.value)} />
          <div style={{ margin: '15px 0', padding: 10, border: '1px dashed #ccc', borderRadius: 8 }}>
            <input type="file" accept=".pdf,.xlsx,.xls,.docx,.doc,.pptx,.ppt,.txt,.csv,.zip,.rar,.7z,.jpg,.jpeg,.png,.webp" onChange={e => setFile(e.target.files?.[0] || null)} />
          </div>
          <button disabled={!title.trim() || busy}>{busy ? 'Publication...' : 'Publier la ressource'}</button>
        </form>
      </div>

      {mine.length > 0 && <h3>Mes ressources</h3>}
      {mine.map(r => (
        <div className="card" key={r.id}>
          <b>{r.title}</b> <small>({r.kind})</small>
          <p>{r.description}</p>
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button className="secondary" onClick={() => void shareExternal(r)}>🔗 Partager</button>
            <button className="secondary" onClick={() => void shareInternal(r)}>📢 Publier sur l'accueil</button>
          </div>
        </div>
      ))}

      <h3>Communauté</h3>
      {others.map(r => (
        <div className="card" key={r.id}>
          <b>{r.title}</b> par {r.profiles?.display_name ?? 'KOMYA'}
          <p>{r.description}</p>
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button className="secondary" onClick={() => void shareExternal(r)}>🔗 Partager</button>
            <button className="secondary" onClick={() => void shareInternal(r)}>📢 Publier sur l'accueil</button>
          </div>
        </div>
      ))}
    </>
  );
}
===== FICHIER : src/components/Resources.tsx =====
import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';
import { KINDS, RES_CATS } from '../lib/format';

type Resource = { id: string; title: string; description: string; kind: string; category: string; price: number | null; rating_avg: number | null; rating_count: number; provider_id: string; profiles: { display_name: string } | null };

export default function Resources({ userId, initialResource }: { userId: string; initialResource: string | null; startOn?: 'provider' | null; onClearInitial?: () => void }) {
  const [items, setItems] = useState<Resource[]>([]);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [kind, setKind] = useState(KINDS[0]);
  const [cat, setCat] = useState(RES_CATS[0]);
  const [price, setPrice] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from('resources')
      .select('id,title,description,kind,category,price,rating_avg,rating_count,provider_id,profiles(display_name)')
      .order('created_at', { ascending: false });
      
    if (err) { 
      console.error("Erreur Supabase Resources:", err);
      setError(frError(err)); 
    } else { 
      setItems((data ?? []) as unknown as Resource[]); 
    }
  }, []);
  
  useEffect(() => { void load(); }, [load]);

  async function publish(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true); setError(''); setInfo('');
    
    let filePath: string | null = null;
    if (file) {
      const ext = file.name.split('.').pop();
      const path = `${userId}/${Date.now()}.${ext}`;
      const up = await supabase.storage.from('resources').upload(path, file);
      if (up.error) { setError(frError(up.error)); setBusy(false); return; }
      filePath = path;
    }

    const { error: err } = await supabase.from('resources').insert({
      title: title.trim(), description: desc.trim(), kind, category: cat, price: price ? parseFloat(price) : null, provider_id: userId, file_path: filePath
    });
    
    if (err) setError(frError(err)); 
    else { setTitle(''); setDesc(''); setPrice(''); setFile(null); void load(); setInfo('Ressource publiée !'); }
    setBusy(false);
  }

  async function shareExternal(r: Resource) {
    const url = `${window.location.origin}/?resource=${r.id}`;
    const shareData = { title: r.title, text: r.description.substring(0, 100), url };
    if (navigator.share) { try { await navigator.share(shareData); } catch {} } 
    else { await navigator.clipboard.writeText(url); setInfo('Lien copié !'); setTimeout(() => setInfo(''), 2000); }
  }

  async function shareInternal(r: Resource) {
    setBusy(true); setInfo('');
    const body = `📚 Nouvelle ressource partagée : ${r.title}\n\n${r.description}\n\n👉 Retrouve-la dans l'onglet Ressources !`;
    const { error: err } = await supabase.from('posts').insert({ body, author_id: userId, category: 'Opportunités et partenariats' });
    if (err) setError(frError(err)); else setInfo('Ressource partagée sur l\'accueil !');
    setBusy(false); setTimeout(() => setInfo(''), 3000);
  }
    if (initialResource) return null;

  const mine = items.filter(i => i.provider_id === userId);
  const others = items.filter(i => i.provider_id !== userId);

  return (
    <>
      <h2>Ressources</h2>
      {error && <p className="error" role="alert" style={{ backgroundColor: '#fee2e2', padding: 10, borderRadius: 8 }}>{error}</p>}
      {info && <p style={{ color: '#10b981', fontWeight: 'bold' }}>{info}</p>}
      
      <div className="card">
        <b>Publier une ressource</b>
        <form onSubmit={e => void publish(e)}>
          <input placeholder="Titre de la ressource" value={title} onChange={e => setTitle(e.target.value)} required />
          <textarea placeholder="Description..." value={desc} onChange={e => setDesc(e.target.value)} rows={3} />
          <div style={{ display: 'flex', gap: 10, margin: '10px 0' }}>
            <select value={kind} onChange={e => setKind(e.target.value)}>{KINDS.map(k => <option key={k}>{k}</option>)}</select>
            <select value={cat} onChange={e => setCat(e.target.value)}>{RES_CATS.map(c => <option key={c}>{c}</option>)}</select>
          </div>
          <input type="number" placeholder="Prix en FCFA (vide = gratuit)" value={price} onChange={e => setPrice(e.target.value)} />
          <div style={{ margin: '15px 0', padding: 10, border: '1px dashed #ccc', borderRadius: 8 }}>
            <input type="file" accept=".pdf,.xlsx,.xls,.docx,.doc,.pptx,.ppt,.txt,.csv,.zip,.rar,.7z,.jpg,.jpeg,.png,.webp" onChange={e => setFile(e.target.files?.[0] || null)} />
          </div>
          <button disabled={!title.trim() || busy}>{busy ? 'Publication...' : 'Publier la ressource'}</button>
        </form>
      </div>

      {mine.length > 0 && <h3>Mes ressources</h3>}
      {mine.map(r => (
        <div className="card" key={r.id}>
          <b>{r.title}</b> <small>({r.kind})</small>
          <p>{r.description}</p>
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button className="secondary" onClick={() => void shareExternal(r)}>🔗 Partager</button>
            <button className="secondary" onClick={() => void shareInternal(r)}>📢 Publier sur l'accueil</button>
          </div>
        </div>
      ))}

      <h3>Communauté</h3>
      {others.map(r => (
        <div className="card" key={r.id}>
          <b>{r.title}</b> par {r.profiles?.display_name ?? 'KOMYA'}
          <p>{r.description}</p>
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button className="secondary" onClick={() => void shareExternal(r)}>🔗 Partager</button>
            <button className="secondary" onClick={() => void shareInternal(r)}>📢 Publier sur l'accueil</button>
          </div>
        </div>
      ))}
    </>
  );
}
===== FICHIER : src/components/InstallPrompt.tsx =====
import { useEffect, useState } from 'react';

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

export default function InstallPrompt() {
  const [evt, setEvt] = useState<BIPEvent | null>(null);
  const [hidden, setHidden] = useState(false);
  const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);

  useEffect(() => {
    const h = (e: Event) => { e.preventDefault(); setEvt(e as BIPEvent); };
    window.addEventListener('beforeinstallprompt', h);
    return () => window.removeEventListener('beforeinstallprompt', h);
  }, []);

  if (standalone || hidden) return null;

  return (
    <div className="card" style={{ border: '1px solid #10b981', backgroundColor: '#f0fdf4', marginBottom: '16px', padding: '12px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <b>📲 Installer KOMYA</b>
          <p style={{ margin: '4px 0 0', fontSize: '0.85em', color: '#666' }}>
            {ios ? "Appuie sur Partager ↗️ puis « Sur l'écran d'accueil »." : "Ajoute l'application à ton écran d'accueil."}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          {evt ? (
            <button onClick={() => void evt.prompt().then(() => setEvt(null))} style={{ padding: '8px 12px', background: '#10b981', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}>
              Installer
            </button>
          ) : (
            <button onClick={() => alert("Ouvre le menu de ton navigateur et choisis 'Installer l'application' ou 'Ajouter à l'écran d'accueil'.")} style={{ padding: '8px 12px', background: '#10b981', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}>
              Comment faire ?
            </button>
          )}
          <button className="secondary" onClick={() => setHidden(true)} style={{ padding: '8px 12px', background: '#e5e7eb', color: '#374151', border: 'none', borderRadius: '6px', cursor: 'pointer' }}>
            Plus tard
          </button>
        </div>
      </div>
    </div>
  );
}
