===== FICHIER : src/components/Lives.tsx =====
```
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
```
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

===== FICHIER : src/components/NetworkView.tsx =====
```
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
```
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
```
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
```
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
```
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
```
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

===== FICHIER : src/components/Onboarding.tsx =====
```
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

===== FICHIER : src/components/AuthScreen.tsx =====
```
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
```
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

===== FICHIER : src/components/Messages.tsx =====
```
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
```

===== FICHIER : index.html =====
```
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
```

===== FICHIER : src/components/PublicInterview.tsx =====
```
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
```

===== FICHIER : src/theme.css =====
```
@media (prefers-color-scheme: dark) {
  :root {
    filter: invert(1) hue-rotate(180deg);
    background-color: #121212 !important;
  }
  img, video, iframe, .logo {
    filter: invert(1) hue-rotate(180deg);
  }
}
```

===== FICHIER : src/lib/format.ts =====
```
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
```

===== FICHIER : src/main.tsx =====
```
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles.css';

// Capture TÔT de l'événement d'installation PWA : il ne se déclenche qu'une fois,
// souvent avant le montage de React. On le garde pour le bouton « Installer ».
type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
(window as unknown as { __komyaBip?: BIPEvent | null }).__komyaBip = null;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  (window as unknown as { __komyaBip?: BIPEvent | null }).__komyaBip = e as BIPEvent;
  window.dispatchEvent(new Event('komya-bip'));
});
window.addEventListener('appinstalled', () => {
  (window as unknown as { __komyaBip?: BIPEvent | null }).__komyaBip = null;
  window.dispatchEvent(new Event('komya-bip'));
});

ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => undefined); });
}
```

===== FICHIER : src/components/InstallPrompt.tsx =====
```
import { useEffect, useState } from 'react';

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const getEvt = () => (window as unknown as { __komyaBip?: BIPEvent | null }).__komyaBip ?? null;

export default function InstallPrompt() {
  const [evt, setEvt] = useState<BIPEvent | null>(getEvt());
  const [hidden, setHidden] = useState(false);
  const [installed, setInstalled] = useState(
    window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);

  useEffect(() => {
    const sync = () => { setEvt(getEvt()); };
    window.addEventListener('komya-bip', sync);
    window.addEventListener('appinstalled', () => { setInstalled(true); });
    return () => { window.removeEventListener('komya-bip', sync); };
  }, []);

  if (installed || hidden) return null;

  async function install() {
    if (!evt) return;
    await evt.prompt();
    const choice = await evt.userChoice;
    if (choice.outcome === 'accepted') setInstalled(true);
    setEvt(null);
  }

  return (
    <div className="card">
      <b>📲 Installer l'application KOMYA</b>
      {evt ? (
        <>
          <p><small>Installation en un touche : KOMYA s'ouvrira comme une vraie application, sans passer par le navigateur.</small></p>
          <p><button onClick={() => void install()}>Installer maintenant</button></p>
        </>
      ) : ios ? (
        <p><small>Sur iPhone : touchez le bouton Partager puis « Sur l'écran d'accueil ».</small></p>
      ) : (
        <p><small>Sur Android : menu ⋮ de Chrome (en haut à droite) puis « Installer l'application » ou « Ajouter à l'écran d'accueil ».</small></p>
      )}
      <button className="secondary" onClick={() => setHidden(true)}>Plus tard</button>
    </div>
  );
}
```

===== FICHIER : src/components/Challenges.tsx =====
```
import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';

type Challenge = { id: string; title: string; description: string; objective: string | null; difficulty: string; duration_days: number | null; ends_at: string | null; kind: 'campagne' | 'express'; by_member: boolean; created_by: string | null; profiles: { display_name: string } | null };
type Action = { id: string; challenge_id: string; title: string };
type Part = { challenge_id: string; status: string };
const LEVELS: Record<string, string> = { easy: 'Facile', intermediate: 'Moyen', advanced: 'Difficile' };
const EMPTY = { title: '', description: '', objective: '', difficulty: 'easy', kind: 'express', duration_days: 7, actions: '' };

export default function Challenges({ userId }: { userId: string }) {
  const [list, setList] = useState<Challenge[]>([]);
  const [parts, setParts] = useState<Part[]>([]);
  const [actions, setActions] = useState<Action[]>([]);
  const [done, setDone] = useState<string[]>([]);
  const [staff, setStaff] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    setError('');
    // Les défis à durée limitée expirés ne sont plus proposés.
    const now = new Date().toISOString();
    const [c, p, r] = await Promise.all([
      supabase.from('challenges').select('id,title,description,objective,difficulty,duration_days,ends_at,kind,by_member,created_by,profiles!challenges_created_by_fkey(display_name)')
        .eq('status', 'published').or(`ends_at.is.null,ends_at.gt.${now}`).order('created_at', { ascending: false }).limit(60),
      supabase.from('challenge_participants').select('challenge_id,status').eq('user_id', userId),
      supabase.from('user_roles').select('role').eq('user_id', userId),
    ]);
    const err = c.error ?? p.error ?? r.error;
    if (err) { setError(frError(err)); return; }
    const chs = (c.data ?? []) as unknown as Challenge[];
    setList(chs); setParts((p.data ?? []) as Part[]); setStaff((r.data ?? []).length > 0);
    if (chs.length) {
      const [a, d] = await Promise.all([
        supabase.from('challenge_actions').select('id,challenge_id,title').in('challenge_id', chs.map(x => x.id)).order('position'),
        supabase.from('challenge_action_progress').select('action_id').eq('user_id', userId),
      ]);
      if (a.error ?? d.error) { setError(frError(a.error ?? d.error)); return; }
      setActions((a.data ?? []) as Action[]); setDone((d.data ?? []).map(x => x.action_id as string));
    }
  }, [userId]);
  useEffect(() => { void load(); }, [load]);

  async function rpc(fn: string, args: Record<string, unknown>, ok?: string) {
    setError(''); setMsg('');
    const { error: err } = await supabase.rpc(fn, args);
    if (err) setError(frError(err)); else { if (ok) setMsg(ok); void load(); }
  }
  async function create(e: FormEvent) {
    e.preventDefault(); setError(''); setMsg('');
    // Un défi sur plusieurs jours se termine automatiquement après sa durée.
    const ends = form.kind === 'campagne' ? new Date(Date.now() + Math.max(1, form.duration_days) * 86400000).toISOString() : null;
    const { data, error: err } = await supabase.from('challenges').insert({
      title: form.title.trim(), description: form.description.trim(), objective: form.objective.trim() || null, difficulty: form.difficulty, kind: form.kind,
      duration_days: form.kind === 'express' ? null : form.duration_days, ends_at: ends, status: 'published', created_by: userId, by_member: !staff,
    }).select('id').single();
    if (err || !data) { setError(frError(err)); return; }
    const lines = form.actions.split('\n').map(s => s.trim()).filter(Boolean);
    if (lines.length) {
      const { error: err2 } = await supabase.from('challenge_actions').insert(lines.map((title, i) => ({ challenge_id: data.id as string, title, position: i })));
      if (err2) { setError(frError(err2)); return; }
    }
    setForm(EMPTY); setShowForm(false); setMsg('Ton défi est publié : les autres membres peuvent le relever.'); void load();
  }
  async function withdraw(id: string) {
    const { error: err } = await supabase.from('challenges').update({ status: 'archived' }).eq('id', id);
    if (err) setError(frError(err)); else void load();
  }

  return (
    <>
      <h2>Défis</h2>
      <p><small>Relève un défi pour progresser, ou propose le tien à la communauté.</small></p>
      <button className={showForm ? 'secondary' : ''} onClick={() => setShowForm(!showForm)}>{showForm ? 'Fermer' : '+ Créer un défi'}</button>
      {showForm && (
        <form className="card" onSubmit={e => void create(e)}>
          <b>Créer un défi</b>
          <input aria-label="Titre" placeholder="Titre du défi" required minLength={3} maxLength={120} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
          <textarea aria-label="Description" placeholder="Que doit faire le membre ?" required minLength={10} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
          <input aria-label="Objectif" placeholder="Objectif (ce que ça lui apporte)" value={form.objective} onChange={e => setForm({ ...form, objective: e.target.value })} />
          <select aria-label="Difficulté" value={form.difficulty} onChange={e => setForm({ ...form, difficulty: e.target.value })}>{Object.entries(LEVELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          <select aria-label="Type de défi" value={form.kind} onChange={e => setForm({ ...form, kind: e.target.value })}><option value="express">Défi express (à faire tout de suite)</option><option value="campagne">Défi sur plusieurs jours</option></select>
          {form.kind === 'campagne' && <input type="number" aria-label="Durée en jours" min={1} max={365} value={form.duration_days} onChange={e => setForm({ ...form, duration_days: Number(e.target.value) })} />}
          {form.kind === 'campagne' && <textarea aria-label="Étapes" placeholder="Étapes à cocher, une par ligne (facultatif)" value={form.actions} onChange={e => setForm({ ...form, actions: e.target.value })} />}
          <button>Publier le défi</button>
        </form>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {msg && <p role="status">{msg}</p>}
      {list.length === 0 && <p>Aucun défi disponible pour le moment. Crée le premier !</p>}
      {list.map(c => {
        const p = parts.find(x => x.challenge_id === c.id);
        const completed = p?.status === 'completed';
        const acts = actions.filter(a => a.challenge_id === c.id);
        const joined = !!p && p.status !== 'withdrawn';
        return (
          <article className="card" key={c.id}>
            <b>{c.title}</b>
            <p><small className="cat">{c.kind === 'express' ? 'Express' : `${c.duration_days ?? '?'} jours`}</small><small className="cat">{LEVELS[c.difficulty] ?? c.difficulty}</small><small className="cat">{c.by_member ? `Par ${c.profiles?.display_name ?? 'un membre'}` : 'Défi KOMYA'}</small></p>
            {c.ends_at && <p><small>⏳ Se termine le {new Date(c.ends_at).toLocaleDateString('fr-FR')}</small></p>}
            <p>{c.description}</p>
            {c.objective && <p><small>Objectif : {c.objective}</small></p>}
            {completed ? <p><b>✅ Défi terminé, bravo !</b></p> : (
              <>
                {c.kind === 'campagne' && !joined && <button className="secondary" onClick={() => void rpc('komya_join_challenge', { cid: c.id })}>Participer</button>}
                {joined && acts.map(a => (
                  <label key={a.id} style={{ display: 'block', margin: '6px 0' }}>
                    <input type="checkbox" checked={done.includes(a.id)} onChange={e => void rpc('komya_toggle_action', { aid: a.id, done: e.target.checked })} /> {a.title}
                  </label>
                ))}
                <button onClick={() => void rpc('komya_complete_challenge', { cid: c.id }, 'Défi terminé : bravo !')}>{c.kind === 'express' ? 'Fait !' : 'J’ai terminé ce défi'}</button>
              </>
            )}
            {(c.created_by === userId || staff) && <> <button className="secondary" onClick={() => void withdraw(c.id)}>Retirer ce défi</button></>}
          </article>
        );
      })}
    </>
  );
}
```

===== FICHIER : supabase/migrations/0011_komya_challenges_expiry.sql =====
```
-- 0011 : clôturer automatiquement les défis à durée limitée expirés
update public.challenges
set status = 'closed'
where status = 'published'
  and ends_at is not null
  and ends_at < now();

-- Les défis sans date de fin restent ouverts.
```

===== FICHIER : src/App.tsx =====
```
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
            <Feed userId={uid} staff={staff} onGo={(t) => setTab(t)} />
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
```

===== FICHIER : src/components/ProfileView.tsx =====
```
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';
import { CONTROL, INTRO_CTXS, stars } from '../lib/format';
import ReportButton from './ReportButton';
import Avatar from './Avatar';

type Prof = { id: string; avatar_url: string | null; display_name: string; country: string | null; city: string | null; sector: string | null; business_name: string | null; member_type: string; bio: string | null; is_provider: boolean; expertise: string | null; experience_text: string | null; references_text: string | null; control_level: number; control_note: string | null };
type Stats = { score: number; level: string; next_level_at: number | null; streak: number; badges: string[]; trust: string[] };
type Summary = { resources: number; avg_rating: number | null; review_count: number };
type Res = { id: string; title: string; kind: string };

export default function ProfileView({ targetId, userId, onBack, onOpenResource }: { targetId: string; userId: string; onBack: () => void; onOpenResource?: (id: string) => void }) {
  const [p, setP] = useState<Prof | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [sum, setSum] = useState<Summary | null>(null);
  const [res, setRes] = useState<Res[]>([]);
  const [nets, setNets] = useState<string[]>([]);
  const [ctx, setCtx] = useState(INTRO_CTXS[0]);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    void (async () => {
      const [a, b, c, d, e] = await Promise.all([
        supabase.from('profiles').select('id,avatar_url,display_name,country,city,sector,business_name,member_type,bio,is_provider,expertise,experience_text,references_text,control_level,control_note').eq('id', targetId).single(),
        supabase.rpc('komya_member_stats', { uid: targetId }),
        supabase.rpc('komya_provider_summary', { pid: targetId }),
        supabase.from('resources').select('id,title,kind').eq('created_by', targetId).eq('published', true).is('suspended_at', null).limit(20),
        supabase.from('network_members').select('networks(name)').eq('user_id', targetId).eq('status', 'active').limit(20),
      ]);
      if (a.error) { setError(frError(a.error)); return; }
      setP(a.data as Prof); setStats((b.data ?? null) as Stats | null); setSum((c.data ?? null) as Summary | null);
      setRes((d.data ?? []) as Res[]);
      setNets((e.data ?? []).map(x => (x.networks as unknown as { name: string } | null)?.name).filter((n): n is string => !!n));
    })();
  }, [targetId]);

  async function write() {
    setError(''); setMsg('');
    const { error: err } = await supabase.rpc('komya_start_conversation', { other: targetId, ctx });
    if (err) setError(frError(err)); else setMsg('Conversation ouverte : retrouve-la dans l’onglet Message.');
  }

  if (error && !p) return <><button className="secondary" onClick={onBack}>← Retour</button><p className="error" role="alert">{error}</p></>;
  if (!p) return <p>Chargement…</p>;
  return (
    <>
      <button className="secondary" onClick={onBack}>← Retour</button>
      <div className="card">
        <p style={{ display: 'flex', alignItems: 'center', gap: 12, margin: 0 }}><Avatar name={p.display_name} url={p.avatar_url} size={64} /><span style={{ fontSize: 22, fontWeight: 800 }}>{p.display_name}</span></p>
        <p><small>{[p.business_name, p.sector, [p.city, p.country].filter(Boolean).join(', ')].filter(Boolean).join(' · ')}</small></p>
        {p.bio && <p>{p.bio}</p>}
        {stats && <p><b>{stats.level}</b> <small>{stats.score} points{stats.next_level_at ? `, prochain niveau à ${stats.next_level_at}` : ''}{stats.streak ? `, série de ${stats.streak} jour(s)` : ''}</small></p>}
        {stats && [...stats.badges, ...stats.trust].length > 0 && <p>{[...stats.badges, ...stats.trust].map(k => <small key={k} className="cat">{k}</small>)}</p>}
        {nets.length > 0 && <p><small>Réseaux : {nets.join(', ')}</small></p>}
      </div>
      {p.is_provider && (
        <div className="card">
          <b>Prestataire</b>
          <p><small>Niveau de contrôle : {CONTROL[p.control_level] ?? CONTROL[0]}. Ce niveau est distinct des avis des clients.</small></p>
          {p.expertise && <p>Expertise : {p.expertise}</p>}
          {p.experience_text && <p>Expérience déclarée : {p.experience_text}</p>}
          {p.references_text && <p>Références : {p.references_text}</p>}
          {sum && <p><small>{sum.resources} ressource(s) · {stars(sum.avg_rating)}{sum.review_count ? ` (${sum.review_count} avis)` : ''}</small></p>}
          {res.map(r => <p key={r.id}>{onOpenResource ? <button className="secondary" onClick={() => onOpenResource(r.id)}>{r.title}</button> : r.title} <small>Gratuit</small></p>)}
        </div>
      )}
      {targetId !== userId && (
        <div className="card">
          <select aria-label="Motif du message" value={ctx} onChange={e => setCtx(e.target.value)}>{INTRO_CTXS.map(c => <option key={c}>{c}</option>)}</select>
          <div className="row"><button onClick={() => void write()}>Écrire</button><ReportButton userId={userId} targetType="profile" targetId={targetId} /></div>
          {msg && <p role="status">{msg}</p>}{error && <p className="error" role="alert">{error}</p>}
        </div>
      )}
    </>
  );
}
```

===== FICHIER : supabase/migrations/0012_komya_infra.sql =====
```
-- 0012 : infrastructure manquante (prestataires, avis, accès, pièces jointes, défis)
-- Idempotent : peut être exécuté plusieurs fois sans risque.

-- ===== 1) Profil prestataire =====
alter table public.profiles add column if not exists is_provider boolean not null default false;
alter table public.profiles add column if not exists expertise text;
alter table public.profiles add column if not exists experience_text text;
alter table public.profiles add column if not exists references_text text;
alter table public.profiles add column if not exists control_level int not null default 0;
alter table public.profiles add column if not exists control_note text;

-- ===== 2) Ressources : colonnes du catalogue prestataire =====
alter table public.resources add column if not exists kind text not null default 'guide';
alter table public.resources add column if not exists delivery_mode text not null default 'text';
alter table public.resources add column if not exists access_conditions text;
alter table public.resources add column if not exists duration text;
alter table public.resources add column if not exists sessions text;
alter table public.resources add column if not exists contact_mode text;
alter table public.resources add column if not exists link_url text;
alter table public.resources add column if not exists file_name text;
alter table public.resources add column if not exists suspended_at timestamptz;
alter table public.resources add column if not exists expires_at timestamptz;

-- Rendre à nouveau visibles les ressources existantes (Trakki, SikaBoss…)
update public.resources set published = true where published is distinct from true;

-- ===== 3) Avis et accès aux ressources =====
create table if not exists public.resource_reviews(
  id uuid primary key default gen_random_uuid(),
  resource_id uuid not null references public.resources(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  rating int not null check(rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now(),
  unique(resource_id, author_id)
);
create table if not exists public.resource_access(
  id uuid primary key default gen_random_uuid(),
  resource_id uuid not null references public.resources(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(resource_id, user_id)
);
create index if not exists komya_reviews_resource_idx on public.resource_reviews(resource_id, created_at desc);
create index if not exists komya_access_user_idx on public.resource_access(user_id);

-- ===== 4) Pièces jointes des publications (plusieurs images) =====
create table if not exists public.post_attachments(
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  file_path text not null,
  name text not null default '',
  type text not null default 'application/octet-stream',
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists komya_post_att_post_idx on public.post_attachments(post_id, position);

-- ===== 5) Sécurité (RLS) =====
alter table public.resources enable row level security;
drop policy if exists komya_resources_read on public.resources;
create policy komya_resources_read on public.resources for select to authenticated using(true);
drop policy if exists komya_resources_insert on public.resources;
create policy komya_resources_insert on public.resources for insert to authenticated with check(created_by = auth.uid());
drop policy if exists komya_resources_update on public.resources;
create policy komya_resources_update on public.resources for update to authenticated using(created_by = auth.uid() or public.komya_is_staff()) with check(created_by = auth.uid() or public.komya_is_staff());
drop policy if exists komya_resources_delete on public.resources;
create policy komya_resources_delete on public.resources for delete to authenticated using(created_by = auth.uid() or public.komya_is_staff());

alter table public.resource_reviews enable row level security;
drop policy if exists komya_reviews_read on public.resource_reviews;
create policy komya_reviews_read on public.resource_reviews for select to authenticated using(true);
drop policy if exists komya_reviews_insert on public.resource_reviews;
create policy komya_reviews_insert on public.resource_reviews for insert to authenticated with check(author_id = auth.uid());

alter table public.resource_access enable row level security;
drop policy if exists komya_access_read on public.resource_access;
create policy komya_access_read on public.resource_access for select to authenticated using(user_id = auth.uid() or public.komya_is_staff());
drop policy if exists komya_access_insert on public.resource_access;
create policy komya_access_insert on public.resource_access for insert to authenticated with check(user_id = auth.uid());

alter table public.post_attachments enable row level security;
drop policy if exists komya_att_read on public.post_attachments;
create policy komya_att_read on public.post_attachments for select to authenticated using(true);
drop policy if exists komya_att_insert on public.post_attachments;
create policy komya_att_insert on public.post_attachments for insert to authenticated with check(
  exists(select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid())
);
drop policy if exists komya_att_delete on public.post_attachments;
create policy komya_att_delete on public.post_attachments for delete to authenticated using(
  exists(select 1 from public.posts p where p.id = post_id and (p.author_id = auth.uid() or public.komya_is_staff()))
);

alter table public.resource_favorites enable row level security;
drop policy if exists komya_fav_read on public.resource_favorites;
create policy komya_fav_read on public.resource_favorites for select to authenticated using(user_id = auth.uid());
drop policy if exists komya_fav_insert on public.resource_favorites;
create policy komya_fav_insert on public.resource_favorites for insert to authenticated with check(user_id = auth.uid());
drop policy if exists komya_fav_delete on public.resource_favorites;
create policy komya_fav_delete on public.resource_favorites for delete to authenticated using(user_id = auth.uid());

-- ===== 6) Bucket de stockage des images de publications =====
insert into storage.buckets(id, name, public) values('post-media', 'post-media', true)
on conflict (id) do update set public = true;
drop policy if exists komya_postmedia_read on storage.objects;
create policy komya_postmedia_read on storage.objects for select using(bucket_id = 'post-media');
drop policy if exists komya_postmedia_write on storage.objects;
create policy komya_postmedia_write on storage.objects for insert to authenticated with check(bucket_id = 'post-media');
drop policy if exists komya_postmedia_update on storage.objects;
create policy komya_postmedia_update on storage.objects for update to authenticated using(bucket_id = 'post-media') with check(bucket_id = 'post-media');
drop policy if exists komya_postmedia_delete on storage.objects;
create policy komya_postmedia_delete on storage.objects for delete to authenticated using(bucket_id = 'post-media');

-- ===== 7) Fonctions serveur =====
create or replace function public.komya_resource_stats(rids uuid[])
returns table(resource_id uuid, avg_rating numeric, review_count bigint, access_count bigint)
language sql stable security definer set search_path = public, pg_temp as $$
  select r.id,
    (select coalesce(round(avg(rv.rating)::numeric, 1), 0) from public.resource_reviews rv where rv.resource_id = r.id),
    (select count(*) from public.resource_reviews rv where rv.resource_id = r.id),
    (select count(*) from public.resource_access ra where ra.resource_id = r.id)
  from unnest(rids) as r(id)
$$;

create or replace function public.komya_provider_dashboard()
returns json language sql stable security definer set search_path = public, pg_temp as $$
  select json_build_object(
    'resources_published', (select count(*) from public.resources where created_by = auth.uid() and published and suspended_at is null),
    'resources_suspended', (select count(*) from public.resources where created_by = auth.uid() and (suspended_at is not null or not published)),
    'free_accesses', (select count(*) from public.resource_access ra join public.resources r on r.id = ra.resource_id where r.created_by = auth.uid()),
    'avg_rating', (select coalesce(round(avg(rv.rating)::numeric, 1), 0) from public.resource_reviews rv join public.resources r on r.id = rv.resource_id where r.created_by = auth.uid()),
    'review_count', (select count(*) from public.resource_reviews rv join public.resources r on r.id = rv.resource_id where r.created_by = auth.uid())
  )
$$;

create or replace function public.komya_review_eligibility(rid uuid)
returns json language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); v_owner uuid;
begin
  if v_uid is null then return json_build_object('allowed', false, 'reason', 'Connexion requise'); end if;
  select created_by into v_owner from public.resources where id = rid;
  if v_owner = v_uid then return json_build_object('allowed', false, 'reason', 'Tu ne peux pas évaluer ta propre ressource.'); end if;
  if not exists(select 1 from public.resource_access where resource_id = rid and user_id = v_uid)
     and not exists(select 1 from public.resource_reviews where resource_id = rid and author_id = v_uid) then
    return json_build_object('allowed', false, 'reason', 'Ajoute la ressource à tes accès avant de la noter.');
  end if;
  return json_build_object('allowed', true);
end $$;

create or replace function public.komya_resource_content(rid uuid)
returns json language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); r public.resources%rowtype;
begin
  select * into r from public.resources where id = rid;
  if not found then return null; end if;
  if not r.published or r.suspended_at is not null then
    if r.created_by is distinct from v_uid and not public.komya_is_staff() then return null; end if;
  end if;
  if r.created_by <> v_uid and not public.komya_is_staff()
     and not exists(select 1 from public.resource_access where resource_id = rid and user_id = v_uid) then
    return null;
  end if;
  return json_build_object('body', r.body, 'file_path', r.file_path, 'link_url', r.link_url, 'file_name', r.file_name);
end $$;

create or replace function public.komya_get_free_resource(rid uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  insert into public.resource_access(resource_id, user_id) values(rid, auth.uid())
  on conflict (resource_id, user_id) do nothing;
end $$;

create or replace function public.komya_report_view_for_provider(rid uuid)
returns json language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); rec record;
begin
  if v_uid is null then return null; end if;
  select * into rec from public.reports
  where target_type = 'resource' and target_id = rid
  order by created_at desc limit 1;
  if not found then return null; end if;
  if not exists(select 1 from public.resources where id = rid and created_by = v_uid) and not public.komya_is_staff() then return null; end if;
  return json_build_object('id', rec.id, 'reason', rec.reason, 'details', rec.details, 'evidence_url', null, 'status', rec.status, 'provider_response', rec.provider_response);
end $$;

create or replace function public.komya_report_respond(rid uuid, txt text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  if not exists(select 1 from public.resources where id = rid and created_by = auth.uid()) then
    raise exception 'Seul le prestataire concerné peut répondre';
  end if;
  update public.reports set provider_response = txt
  where target_type = 'resource' and target_id = rid;
end $$;

alter table public.reports add column if not exists provider_response text;

create or replace function public.komya_member_stats(uid uuid)
returns json language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_score int; v_badges text[];
begin
  select
    (select count(*) from public.posts where author_id = uid and deleted_at is null) * 10
    + (select count(*) from public.comments where author_id = uid and deleted_at is null) * 5
    + (select count(*) from public.reactions where user_id = uid) * 2
    + (select count(*) from public.challenge_participants where user_id = uid and status = 'completed') * 20
  into v_score;
  v_badges := array(
    select b.label from (values
      (0, 'Débutant'), (50, 'Apprenti'), (100, 'Confirmé'), (200, 'Expert'), (500, 'Maître')
    ) as b(min, label) where v_score >= b.min
  );
  return json_build_object(
    'score', v_score,
    'level', (select b.label from (values (0,'Débutant'),(50,'Apprenti'),(100,'Confirmé'),(200,'Expert'),(500,'Maître')) as b(min,label) where v_score >= b.min order by b.min desc limit 1),
    'next_level_at', (select min(b.min) from (values (0),(50),(100),(200),(500)) as b(min) where b.min > v_score),
    'streak', 0,
    'badges', to_jsonb(v_badges),
    'trust', '[]'::jsonb
  );
end $$;

create or replace function public.komya_provider_summary(pid uuid)
returns json language sql stable security definer set search_path = public, pg_temp as $$
  select json_build_object(
    'resources', (select count(*) from public.resources where created_by = pid and published),
    'avg_rating', (select coalesce(round(avg(rv.rating)::numeric, 1), 0) from public.resource_reviews rv join public.resources r on r.id = rv.resource_id where r.created_by = pid),
    'review_count', (select count(*) from public.resource_reviews rv join public.resources r on r.id = rv.resource_id where r.created_by = pid)
  )
$$;

create or replace function public.komya_start_conversation(other uuid, ctx text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); v_cid uuid;
begin
  if v_uid is null then raise exception 'Connexion requise'; end if;
  if other = v_uid then raise exception 'Tu ne peux pas discuter avec toi-même'; end if;
  select c.conversation_id into v_cid
  from public.conversation_members c
  join public.conversation_members o on o.conversation_id = c.conversation_id and o.user_id = other
  join public.conversations cc on cc.id = c.conversation_id
  where c.user_id = v_uid and cc.created_by = v_uid
  limit 1;
  if v_cid is null then
    insert into public.conversations(created_by) values(v_uid) returning id into v_cid;
    insert into public.conversation_members(conversation_id, user_id) values(v_cid, v_uid), (v_cid, other);
    if coalesce(ctx, '') <> '' then
      insert into public.messages(conversation_id, sender_id, body)
      values(v_cid, v_uid, 'Bonjour ! ' || ctx);
    end if;
  end if;
end $$;

-- ===== 8) Défis : appliquer leur durée et clôturer les expirés =====
update public.challenges
set ends_at = created_at + make_interval(days => duration_days)
where kind = 'campagne' and ends_at is null and duration_days is not null;

update public.challenges set status = 'closed'
where status = 'published' and ends_at is not null and ends_at < now();
```

===== FICHIER : src/components/Resources.tsx =====
```
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';
import { RES_CATS } from '../lib/format';
import ProviderSpace from './ProviderSpace';
import ResourceDetail from './ResourceDetail';

// Catalogue + espace prestataire + favoris, sur le schéma réel des ressources.
type Resource = {
  id: string; title: string; summary: string | null; category: string | null; kind: string | null;
  delivery_mode: string | null; expires_at: string | null; suspended_at: string | null;
  published: boolean; created_by: string | null; created_at: string;
  profiles: { display_name: string } | null;
};

export default function Resources({ userId, initialResource, startOn, onClearInitial }: {
  userId: string; initialResource: string | null; startOn?: 'provider' | null; onClearInitial?: () => void;
}) {
  const [items, setItems] = useState<Resource[]>([]);
  const [favs, setFavs] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [cat, setCat] = useState('Toutes');
  const [open, setOpen] = useState<string | null>(initialResource);
  const [showProvider, setShowProvider] = useState(startOn === 'provider');

  const load = useCallback(async () => {
    setError('');
    const [r, f] = await Promise.all([
      supabase.from('resources').select('id,title,summary,category,kind,delivery_mode,expires_at,suspended_at,published,created_by,created_at,profiles!resources_created_by_fkey(display_name)')
        .order('created_at', { ascending: false }).limit(100),
      supabase.from('resource_favorites').select('resource_id').eq('user_id', userId),
    ]);
    if (r.error ?? f.error) { setError(frError(r.error ?? f.error)); return; }
    setItems((r.data ?? []) as unknown as Resource[]);
    setFavs((f.data ?? []).map(x => x.resource_id as string));
  }, [userId]);
  useEffect(() => { void load(); }, [load]);

  async function toggleFav(id: string) {
    if (favs.includes(id)) {
      const { error: err } = await supabase.from('resource_favorites').delete().eq('resource_id', id).eq('user_id', userId);
      if (!err) setFavs(favs.filter(f => f !== id));
    } else {
      const { error: err } = await supabase.from('resource_favorites').insert({ resource_id: id, user_id: userId });
      if (err && (err as { code?: string }).code !== '23505') setError(frError(err));
      else setFavs([...favs, id]);
    }
  }

  async function shareExternal(r: Resource) {
    const url = `${window.location.origin}/?resource=${r.id}`;
    if (navigator.share) { try { await navigator.share({ title: r.title, text: r.summary ?? 'Ressource KOMYA', url }); } catch { /* annulé */ } }
    else { await navigator.clipboard.writeText(url); setInfo('Lien copié !'); setTimeout(() => setInfo(''), 2000); }
  }

  const KIND_LABEL: Record<string, string> = { guide: 'Guide', formation: 'Formation', outil: 'Outil', service: 'Service', modele: 'Modèle', modèle: 'Modèle' };
  const KIND_ICON: Record<string, string> = { guide: '📖', formation: '🎓', outil: '🧰', service: '🛠️', modele: '📄', modèle: '📄' };

  if (open) {
    return <ResourceDetail id={open} userId={userId} onBack={() => { setOpen(null); if (onClearInitial) onClearInitial(); }} onProvider={() => { setOpen(null); setShowProvider(true); }} />;
  }

  const shown = cat === 'Toutes' ? items : items.filter(i => i.category === cat);
  const favItems = items.filter(i => favs.includes(i.id));

  return (
    <>
      <h2>Ressources</h2>
      {error && <p className="error" role="alert">{error}</p>}
      {info && <p role="status">{info}</p>}

      <button className={showProvider ? 'secondary' : ''} onClick={() => setShowProvider(!showProvider)}>
        {showProvider ? 'Masquer mon espace prestataire' : '🏪 Mon espace prestataire'}
      </button>
      {showProvider && <ProviderSpace userId={userId} />}

      <h3>📚 Catalogue de la communauté</h3>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', padding: '6px 0' }}>
        {['Toutes', ...RES_CATS].map(c => (
          <button key={c} className={cat === c ? '' : 'secondary'} onClick={() => setCat(c)}>{c}</button>
        ))}
      </div>

      {favItems.length > 0 && <h4>❤️ Mes ressources enregistrées</h4>}
      {favItems.map(r => <ResourceCard key={r.id} r={r} fav={true} onFav={() => void toggleFav(r.id)} onOpen={() => setOpen(r.id)} onShare={() => void shareExternal(r)} KIND_LABEL={KIND_LABEL} KIND_ICON={KIND_ICON} />)}

      <h4>Tout le catalogue</h4>
      {shown.length === 0 && <p>Aucune ressource dans cette catégorie pour le moment.</p>}
      {shown.filter(r => !favs.includes(r.id)).map(r => <ResourceCard key={r.id} r={r} fav={false} onFav={() => void toggleFav(r.id)} onOpen={() => setOpen(r.id)} onShare={() => void shareExternal(r)} KIND_LABEL={KIND_LABEL} KIND_ICON={KIND_ICON} />)}
    </>
  );
}

function ResourceCard({ r, fav, onFav, onOpen, onShare, KIND_LABEL, KIND_ICON }: {
  r: Resource; fav: boolean; onFav: () => void; onOpen: () => void; onShare: () => void;
  KIND_LABEL: Record<string, string>; KIND_ICON: Record<string, string>;
}) {
  const expired = r.expires_at ? new Date(r.expires_at) < new Date() : false;
  if (expired || r.suspended_at) return null;
  return (
    <article className="card">
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        <small className="cat">{KIND_ICON[r.kind ?? ''] ?? '📚'} {KIND_LABEL[r.kind ?? ''] ?? r.kind ?? 'Ressource'}</small>
        {r.category && <small className="cat">{r.category}</small>}
        <small className="cat">{r.delivery_mode === 'online' ? 'En ligne' : r.delivery_mode === 'presentiel' ? 'En personne' : r.delivery_mode === 'mixte' ? 'Hybride' : 'Texte'}</small>
      </div>
      <b style={{ display: 'block', margin: '6px 0' }}>{r.title}</b>
      {r.summary && <p>{r.summary}</p>}
      <p><small>Par {r.profiles?.display_name ?? 'KOMYA'} · {new Date(r.created_at).toLocaleDateString('fr-FR')}</small></p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button className="secondary" onClick={onOpen}>📖 Lire</button>
        <button className="secondary" aria-label="Enregistrer" onClick={onFav}>{fav ? '❤️' : '🤍'}</button>
        <button className="secondary" aria-label="Partager" onClick={onShare}>🔗</button>
      </div>
    </article>
  );
}
```


===== FICHIER : src/components/Feed.tsx =====
```
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';
import { callFn } from '../lib/functions';
import PostCard from './PostCard';
import Lives from './Lives';
import type { Post } from './PostCard';

const PAGE = 20;

export default function Feed({ userId, staff = false, onGo }: { userId: string; staff?: boolean; onGo?: (tab: 'publier' | 'challenges' | 'resources') => void }) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [more, setMore] = useState(true);

  const load = useCallback(async (offset: number) => {
    setLoading(true);
    const { data, error: err } = await supabase.from('posts')
      .select('id,body,created_at,author_id,category,pinned,views,image_path,profiles!posts_author_id_fkey(display_name,avatar_url)')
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
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', padding: '4px 0 8px' }}>
        <button className="secondary" onClick={() => onGo?.('publier')}>➕ Publier</button>
        <button className="secondary" onClick={() => onGo?.('challenges')}>🎯 Défis</button>
        <button className="secondary" onClick={() => onGo?.('resources')}>📚 Ressources</button>
      </div>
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
```
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';
import ReportButton from './ReportButton';
import Attachments from './Attachments';
import Avatar from './Avatar';

export type Post = { id: string; category?: string; body: string; created_at: string; author_id: string; image_path?: string | null; pinned?: boolean; profiles: { display_name: string; avatar_url?: string | null } | null };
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
      <Attachments postId={post.id} legacyPath={post.image_path ?? null} />
      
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
```

===== FICHIER : supabase/migrations/0013_komya_fix_media.sql =====
```sql
-- 0013 : correctifs médias — colonnes fichiers des ressources, bucket prestataire, expiration auto
-- Idempotent : peut être exécuté plusieurs fois.

-- Colonnes fichiers attendues par l'espace prestataire
alter table public.resources add column if not exists file_type text;
alter table public.resources add column if not exists file_size bigint;
alter table public.resources add column if not exists by_member boolean not null default false;

-- Bucket des fichiers prestataires (lecture réservée aux membres connectés)
insert into storage.buckets(id, name, public) values('resource-files', 'resource-files', false)
on conflict (id) do update set public = false;
drop policy if exists komya_resfiles_read on storage.objects;
create policy komya_resfiles_read on storage.objects for select to authenticated using(bucket_id = 'resource-files');
drop policy if exists komya_resfiles_write on storage.objects;
create policy komya_resfiles_write on storage.objects for insert to authenticated with check(bucket_id = 'resource-files');
drop policy if exists komya_resfiles_update on storage.objects;
create policy komya_resfiles_update on storage.objects for update to authenticated using(bucket_id = 'resource-files') with check(bucket_id = 'resource-files');
drop policy if exists komya_resfiles_delete on storage.objects;
create policy komya_resfiles_delete on storage.objects for delete to authenticated using(bucket_id = 'resource-files');

-- Rappels : clôturer les défis dont la durée est passée
update public.challenges
set ends_at = created_at + make_interval(days => duration_days)
where kind = 'campagne' and ends_at is null and duration_days is not null;

update public.challenges set status = 'closed'
where status = 'published' and ends_at is not null and ends_at < now();

-- Rendre visibles les ressources existantes
update public.resources set published = true where published is distinct from true;
```



===== FICHIER : src/components/ResourceDetail.tsx =====
```
import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';
import { CONTROL, stars } from '../lib/format';
import ReportButton from './ReportButton';
import Countdown from './Countdown';

type Res = { id: string; title: string; summary: string | null; category: string | null; kind: string; created_by: string | null; access_conditions: string | null; delivery_mode: string; duration: string | null; sessions: string | null; contact_mode: string | null; suspended_at: string | null; expires_at: string | null; profiles: { display_name: string; control_level: number } | null };
type Content = { body: string | null; file_path: string | null; link_url: string | null; file_name: string | null };
type Review = { id: string; rating: number; comment: string | null; created_at: string; profiles: { display_name: string } | null };
type Stat = { avg_rating: number | null; review_count: number; access_count: number };
type Elig = { allowed: boolean; reason?: string };

export default function ResourceDetail({ id, userId, onBack, onProvider }: { id: string; userId: string; onBack: () => void; onProvider: (id: string) => void }) {
  const [r, setR] = useState<Res | null>(null);
  const [stat, setStat] = useState<Stat | null>(null);
  const [access, setAccess] = useState(false);
  const [content, setContent] = useState<Content | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [elig, setElig] = useState<Elig | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [staff, setStaff] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    const [a, s, acc, rev, el, roles] = await Promise.all([
      supabase.from('resources').select('id,title,summary,category,kind,created_by,access_conditions,delivery_mode,duration,sessions,contact_mode,suspended_at,expires_at,profiles!resources_created_by_fkey(display_name,control_level)').eq('id', id).single(),
      supabase.rpc('komya_resource_stats', { rids: [id] }),
      supabase.from('resource_access').select('resource_id').eq('resource_id', id).eq('user_id', userId).maybeSingle(),
      supabase.from('resource_reviews').select('id,rating,comment,created_at,profiles!resource_reviews_author_id_fkey(display_name)').eq('resource_id', id).order('created_at', { ascending: false }).limit(30),
      supabase.rpc('komya_review_eligibility', { rid: id }),
      supabase.from('user_roles').select('role').eq('user_id', userId),
    ]);
    setStaff((roles.data ?? []).length > 0);
    if (a.error) { setError(frError(a.error)); return; }
    const res = a.data as unknown as Res;
    setR(res);
    setStat(((s.data ?? [])[0] ?? null) as Stat | null);
    const has = !!acc.data || res.created_by === userId;
    setAccess(has);
    setReviews((rev.data ?? []) as unknown as Review[]);
    setElig((el.data ?? null) as Elig | null);
    if (has) {
      const c = await supabase.rpc('komya_resource_content', { rid: id });
      if (!c.error) setContent(c.data as Content);
    }
  }, [id, userId]);
  useEffect(() => { void load(); }, [load]);

  async function activate() {
    const { error: err } = await supabase.rpc('komya_get_free_resource', { rid: id });
    if (err) setError(frError(err)); else { setMsg('Ressource ajoutée à tes accès.'); void load(); }
  }
  async function removeResource() {
    if (!window.confirm('Supprimer définitivement cette ressource ? Ses fichiers seront effacés et les membres n’y auront plus accès.')) return;
    if (content?.file_path) await supabase.storage.from('resource-files').remove([content.file_path]);
    const { error: derr } = await supabase.from('resources').delete().eq('id', id);
    if (derr) setError(frError(derr)); else onBack();
  }
  async function openFile() {
    if (!content?.file_path) return;
    const { data, error: err } = await supabase.storage.from('resource-files').createSignedUrl(content.file_path, 120);
    if (err || !data) setError(frError(err, 'Fichier indisponible.')); else window.open(data.signedUrl, '_blank', 'noopener');
  }
  async function review(e: FormEvent) {
    e.preventDefault();
    const { error: err } = await supabase.from('resource_reviews').insert({ resource_id: id, author_id: userId, rating, comment: comment.trim() || null });
    if (err) setError(frError(err)); else { setComment(''); setMsg('Merci pour ton avis.'); void load(); }
  }

  if (!r) return <><button className="secondary" onClick={onBack}>← Retour</button>{error ? <p className="error" role="alert">{error}</p> : <p>Chargement…</p>}</>;
  const owner = r.created_by === userId;
  return (
    <>
      <button className="secondary" onClick={onBack}>← Retour</button>
      <div className="card">
        <h2>{r.title}</h2>
        <p><small className="cat">{r.kind}</small>{r.category && <small className="cat">{r.category}</small>}<small className="cat">Gratuit</small>{r.expires_at && <Countdown until={r.expires_at} />}</p>
        {r.summary && <p>{r.summary}</p>}
        <p><small>{stars(stat?.avg_rating)}{stat?.review_count ? ` (${stat.review_count} avis)` : ''} · {stat?.access_count ?? 0} accès</small></p>
        <p><small>Livraison : {r.delivery_mode}{r.duration ? ` · Durée : ${r.duration}` : ''}{r.sessions ? ` · Séances : ${r.sessions}` : ''}</small></p>
        {r.access_conditions && <p><small>Conditions d’accès : {r.access_conditions}</small></p>}
        {r.contact_mode && <p><small>Prise de contact : {r.contact_mode}</small></p>}
        <p>{r.created_by ? <><button className="secondary" onClick={() => onProvider(r.created_by as string)}>{r.profiles?.display_name ?? 'Prestataire'}</button> <small>{CONTROL[r.profiles?.control_level ?? 0]}</small></> : <small>Proposé par l’équipe KOMYA</small>}</p>
        {r.suspended_at && <p className="error">Cette ressource est suspendue.</p>}
        {!access && !r.suspended_at && <button onClick={() => void activate()}>Accéder gratuitement</button>}
        {!owner && <ReportButton userId={userId} targetType="resource" targetId={id} />}
        {(owner || staff) && <button className="secondary" onClick={() => void removeResource()}>Supprimer cette ressource</button>}
      </div>
      {msg && <p role="status">{msg}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {access && content && (
        <div className="card">
          <b>Ton contenu</b>
          {content.body && <p style={{ whiteSpace: 'pre-wrap' }}>{content.body}</p>}
          {content.link_url && <p><a href={content.link_url} target="_blank" rel="noopener noreferrer">Ouvrir le lien d’accès</a></p>}
          {content.file_path && <p><button onClick={() => void openFile()}>Télécharger {content.file_name ?? 'le fichier'}</button></p>}
          {!content.body && !content.link_url && !content.file_path && <p><small>Le prestataire te contactera selon les modalités indiquées.</small></p>}
        </div>
      )}
      {access && !owner && elig && (elig.allowed ? (
        <form className="card" onSubmit={e => void review(e)}>
          <b>Donner mon avis</b>
          <select aria-label="Note" value={rating} onChange={e => setRating(Number(e.target.value))}>{[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>{'★'.repeat(n)}{'☆'.repeat(5 - n)} {n}/5</option>)}</select>
          <textarea aria-label="Commentaire" placeholder="Qualité, conformité à la description, utilité pour ton entreprise…" maxLength={2000} value={comment} onChange={e => setComment(e.target.value)} />
          <button>Publier mon avis</button>
        </form>
      ) : elig.reason && <p><small>{elig.reason}.</small></p>)}
      <h3>Avis</h3>
      {reviews.length === 0 && <p>Pas encore d’avis. Seuls les membres ayant réellement accédé à la ressource peuvent en laisser.</p>}
      {reviews.map(v => <div className="card" key={v.id}><b>{'★'.repeat(v.rating)}</b> <small>{v.profiles?.display_name ?? 'Membre'}, {new Date(v.created_at).toLocaleDateString('fr-FR')}</small>{v.comment && <p>{v.comment}</p>}</div>)}
    </>
  );
}
```

===== FICHIER : src/lib/image.ts =====
```
export const MAX_FILE = 1572864; // 1,5 Mo
export const MAX_POST = 3000;
export const MAX_FILES = 4;
export const MAX_LINKS = 3;
const MIME: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', pdf: 'application/pdf', txt: 'text/plain', csv: 'text/csv',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', doc: 'application/msword', xls: 'application/vnd.ms-excel', ppt: 'application/vnd.ms-powerpoint', mp3: 'audio/mpeg', mp4: 'video/mp4' };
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



===== FICHIER : src/components/ProviderSpace.tsx =====
```
import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';
import { DELIVERY, KINDS, RES_CATS, stars } from '../lib/format';
import { MAX_FILE, extOf, mimeOf, prettySize } from '../lib/image';
import Countdown from './Countdown';

type Dash = { resources_published: number; resources_suspended: number; free_accesses: number; avg_rating: number | null; review_count: number };
type MyRes = { id: string; title: string; kind: string; published: boolean; suspended_at: string | null; expires_at: string | null; file_path: string | null };
const DURATIONS: [string, string][] = [['', 'Sans limite de temps'], ['1', 'Disparaît après 1 heure'], ['24', 'Disparaît après 24 heures'], ['72', 'Disparaît après 3 jours'], ['168', 'Disparaît après 7 jours'], ['720', 'Disparaît après 30 jours'], ['custom', 'Choisir une date et une heure']];
type Stat = { resource_id: string; avg_rating: number | null; review_count: number; access_count: number };
type Rev = { id: string; rating: number; comment: string | null; created_at: string; resources: { title: string } | null; profiles: { display_name: string } | null };
type Case = { id: string; reason: string; details: string | null; evidence_url: string | null; status: string; provider_response: string | null };
const FILE_EXTS = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'csv', 'png', 'jpg', 'jpeg', 'webp', 'mp3', 'mp4'];
// Valeurs attendues en base (minuscules), distinctes des libellés affichés.
const KIND_VALUES: Record<string, string> = { Formation: 'formation', Outil: 'outil', Service: 'service', Modèle: 'modele', modele: 'modele', formation: 'formation', outil: 'outil', service: 'service' };
const DELIVERY_VALUES: Record<string, string> = { 'En ligne': 'online', 'Présentiel': 'presentiel', 'Mixte': 'mixte', online: 'online', presentiel: 'presentiel', mixte: 'mixte' };

export default function ProviderSpace({ userId }: { userId: string }) {
  const [isProvider, setIsProvider] = useState<boolean | null>(null);
  const [dash, setDash] = useState<Dash | null>(null);
  const [mine, setMine] = useState<MyRes[]>([]);
  const [stats, setStats] = useState<Record<string, Stat>>({});
  const [reviews, setReviews] = useState<Rev[]>([]);
  const [cases, setCases] = useState<Case[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [act, setAct] = useState({ expertise: '', experience_text: '', references_text: '' });
  const [f, setF] = useState({ title: '', summary: '', category: RES_CATS[0], kind: KINDS[0], delivery_mode: DELIVERY[0], access_conditions: '', duration: '', sessions: '', contact_mode: '', body: '', link_url: '' });
  const [file, setFile] = useState<File | null>(null);
  const [dur, setDur] = useState('');
  const [until, setUntil] = useState('');

  const load = useCallback(async () => {
    const p = await supabase.from('profiles').select('is_provider').eq('id', userId).single();
    if (p.error) { setError(frError(p.error)); return; }
    const prov = !!p.data?.is_provider;
    setIsProvider(prov);
    if (!prov) return;
    const [d, m, rv, n] = await Promise.all([
      supabase.rpc('komya_provider_dashboard'),
      supabase.from('resources').select('id,title,kind,published,suspended_at,expires_at,file_path').eq('created_by', userId).order('created_at', { ascending: false }),
      supabase.from('resource_reviews').select('id,rating,comment,created_at,resources!inner(title,created_by),profiles!resource_reviews_author_id_fkey(display_name)').eq('resources.created_by', userId).order('created_at', { ascending: false }).limit(30),
      supabase.from('notifications').select('entity_id').eq('user_id', userId).eq('kind', 'report_explanation').order('created_at', { ascending: false }).limit(10),
    ]);
    setDash((d.data ?? null) as Dash | null);
    const list = (m.data ?? []) as MyRes[];
    setMine(list); setReviews((rv.data ?? []) as unknown as Rev[]);
    if (list.length) {
      const s = await supabase.rpc('komya_resource_stats', { rids: list.map(x => x.id) });
      setStats(Object.fromEntries(((s.data ?? []) as Stat[]).map(x => [x.resource_id, x])));
    }
    const ids = [...new Set((n.data ?? []).map(x => x.entity_id as string).filter(Boolean))];
    const got: Case[] = [];
    for (const id of ids) { const v = await supabase.rpc('komya_report_view_for_provider', { rid: id }); if (!v.error && v.data) got.push(v.data as Case); }
    setCases(got);
  }, [userId]);
  useEffect(() => { void load(); }, [load]);

  async function activate(e: FormEvent) {
    e.preventDefault();
    const { error: err } = await supabase.from('profiles').update({ is_provider: true, ...act }).eq('id', userId);
    if (err) setError(frError(err)); else { setMsg('Ton espace prestataire est activé. Tu gardes ton compte de membre.'); void load(); }
  }
  function pickFile(list: FileList | null) {
    const x = list?.[0]; setError('');
    if (!x) { setFile(null); return; }
    if (!FILE_EXTS.includes(extOf(x.name))) { setError('Formats acceptés : PDF, Word, Excel, PowerPoint, TXT, CSV, JPG, PNG, MP3, MP4.'); return; }
    if (x.size > MAX_FILE) { setError('Le fichier est trop volumineux : il fait ' + prettySize(x.size) + ', alors que la limite est de 1,5 Mo.'); return; }
    setFile(x);
  }
  async function publish(e: FormEvent) {
    e.preventDefault(); setError(''); setMsg('');
    // Validation précise, champ par champ. Seuls le titre et la catégorie sont
    // obligatoires ; tous les autres champs sont facultatifs.
    const title = f.title.trim();
    if (!title) { setError('Le titre est obligatoire.'); return; }
    if (!f.category) { setError('La catégorie est obligatoire.'); return; }
    const link = f.link_url.trim();
    if (link && !/^https?:\/\/\S+$/i.test(link)) { setError('Le lien n’est pas une URL valide : il doit commencer par http:// ou https://.'); return; }
    if (file && file.size > MAX_FILE) { setError('Le fichier est trop volumineux : 1,5 Mo maximum.'); return; }
    let expires: string | null = null;
    if (dur === 'custom') {
      const d = new Date(until);
      if (!until || Number.isNaN(d.getTime()) || d.getTime() < Date.now() + 5 * 60000) { setError('Choisis une date et une heure situées au moins 5 minutes dans le futur.'); return; }
      expires = d.toISOString();
    } else if (dur) expires = new Date(Date.now() + Number(dur) * 3600000).toISOString();
    let meta: { file_path: string; file_name: string; file_type: string; file_size: number } | null = null;
    if (file) {
      const path = `${userId}/${Date.now()}-${file.name.replace(/[^\w.-]/g, '_')}`;
      const up = await supabase.storage.from('resource-files').upload(path, file, { contentType: mimeOf(file.name) ?? file.type });
      if (up.error) { setError(frError(up.error)); return; }
      meta = { file_path: path, file_name: file.name, file_type: file.type, file_size: file.size };
    }
    const { error: err } = await supabase.from('resources').insert({
      created_by: userId, title,
      summary: f.summary.trim() || null,
      category: f.category,
      kind: KIND_VALUES[f.kind] ?? 'formation',
      delivery_mode: DELIVERY_VALUES[f.delivery_mode] ?? 'online',
      access_conditions: f.access_conditions.trim() || null,
      duration: f.duration.trim() || null,
      sessions: f.sessions.trim() || null,
      contact_mode: f.contact_mode.trim() || null,
      body: f.body.trim() || null,
      link_url: link || null,
      published: true, by_member: true, expires_at: expires, ...(meta ?? {}),
    });
    if (err) setError(frError(err)); else { setMsg(expires ? 'Ressource publiée : elle disparaîtra automatiquement à l’échéance choisie.' : 'Ressource publiée : elle est visible dans le catalogue.'); setFile(null); setDur(''); setUntil(''); setF({ ...f, title: '', summary: '', body: '', link_url: '', access_conditions: '', duration: '', sessions: '', contact_mode: '' }); void load(); }
  }
  async function toggle(r: MyRes) {
    const { error: err } = await supabase.from('resources').update({ published: !r.published }).eq('id', r.id);
    if (err) setError(frError(err)); else void load();
  }
  async function remove(r: MyRes) {
    if (!window.confirm(`Supprimer définitivement « ${r.title} » ? Ses fichiers seront effacés et les membres n’y auront plus accès.`)) return;
    if (r.file_path) await supabase.storage.from('resource-files').remove([r.file_path]);
    const { error: derr } = await supabase.from('resources').delete().eq('id', r.id);
    if (derr) setError(frError(derr)); else { setMsg('Ressource supprimée.'); void load(); }
  }
  async function answer(id: string) {
    const { error: err } = await supabase.rpc('komya_report_respond', { rid: id, txt: answers[id] ?? '' });
    if (err) setError(frError(err)); else { setMsg('Ta version des faits a été transmise à l’équipe.'); void load(); }
  }
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  if (isProvider === null) return <p>Chargement…</p>;
  if (!isProvider) return (
    <form className="card" onSubmit={e => void activate(e)}>
      <h2>Devenir prestataire</h2>
      <p><small>Publie des formations, outils, fichiers ou services pour la communauté. Aucun document n’est demandé. Tu gardes ton compte de membre.</small></p>
      <input aria-label="Domaine d’expertise" placeholder="Domaine d’expertise" required value={act.expertise} onChange={e => setAct({ ...act, expertise: e.target.value })} />
      <textarea aria-label="Expérience" placeholder="Ton expérience (déclarative)" value={act.experience_text} onChange={e => setAct({ ...act, experience_text: e.target.value })} />
      <textarea aria-label="Références" placeholder="Références (facultatif)" value={act.references_text} onChange={e => setAct({ ...act, references_text: e.target.value })} />
      <button>Activer mon espace prestataire</button>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
  return (
    <>
      <h2>Mon espace prestataire</h2>
      {msg && <p role="status">{msg}</p>}{error && <p className="error" role="alert">{error}</p>}
      {dash && (
        <div className="card">
          <b>Mon activité</b>
          <p>{dash.resources_published} ressource(s) publiée(s) · {dash.free_accesses} accès au total · {stars(dash.avg_rating)}{dash.review_count ? ` (${dash.review_count} avis)` : ''}</p>
          {dash.resources_suspended > 0 && <p className="error">{dash.resources_suspended} ressource(s) suspendue(s) par la modération.</p>}
        </div>
      )}
      {cases.filter(c => c.status !== 'resolved' && c.status !== 'dismissed').map(c => (
        <div className="card" key={c.id}>
          <b>Un signalement te concerne</b>
          <p><small>Motif : {c.reason}{c.details ? ` · ${c.details}` : ''}</small></p>
          {c.provider_response ? <p><small>Ta réponse : {c.provider_response}</small></p> : <>
            <textarea aria-label="Ta version des faits" placeholder="Explique ta version des faits" value={answers[c.id] ?? ''} onChange={e => setAnswers({ ...answers, [c.id]: e.target.value })} />
            <button disabled={!(answers[c.id] ?? '').trim()} onClick={() => void answer(c.id)}>Envoyer ma réponse</button></>}
        </div>
      ))}
      <form className="card" onSubmit={e => void publish(e)}>
        <b>Publier une ressource</b>
        <small>Seuls le titre et la catégorie sont obligatoires. Tous les autres champs sont facultatifs : renseigne seulement ce qui correspond à ta ressource.</small>
        <input aria-label="Titre" placeholder="Titre" required value={f.title} onChange={set('title')} />
        <textarea aria-label="Description" placeholder="Description visible par tous (facultatif)" value={f.summary} onChange={set('summary')} />
        <select aria-label="Type" value={f.kind} onChange={set('kind')}>{KINDS.map(k => <option key={k} value={k}>{k}</option>)}</select>
        <select aria-label="Catégorie" value={f.category} onChange={set('category')}>{RES_CATS.map(c => <option key={c}>{c}</option>)}</select>
        <select aria-label="Mode de livraison" value={f.delivery_mode} onChange={set('delivery_mode')}>{DELIVERY.map(d => <option key={d} value={d}>{d}</option>)}</select>
        <textarea aria-label="Contenu réservé" placeholder="Contenu réservé à ceux qui accèdent à la ressource (texte, facultatif)" value={f.body} onChange={set('body')} />
        <input aria-label="Lien d’accès" placeholder="Lien d’accès réservé (https://…, facultatif)" value={f.link_url} onChange={set('link_url')} />
        <input aria-label="Fichier" type="file" accept="application/pdf,image/*,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.mp3,.mp4" onChange={e => pickFile(e.target.files)} />
        <small>Fichier : 1,5 Mo maximum (facultatif).</small>
        <input aria-label="Conditions d’accès" placeholder="Conditions d’accès (facultatif)" value={f.access_conditions} onChange={set('access_conditions')} />
        {['Formation', 'Coaching', 'Conseil', 'Service'].includes(f.kind) && <>
          <input aria-label="Durée" placeholder="Durée (facultatif)" value={f.duration} onChange={set('duration')} />
          <input aria-label="Séances" placeholder="Nombre et contenu des séances (facultatif)" value={f.sessions} onChange={set('sessions')} />
          <input aria-label="Prise de contact" placeholder="Comment te contacter (WhatsApp, appel…)" value={f.contact_mode} onChange={set('contact_mode')} />
        </>}
        <label><small>Durée de visibilité</small>
          <select aria-label="Durée de visibilité" value={dur} onChange={e => setDur(e.target.value)}>{DURATIONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        {dur === 'custom' && <input aria-label="Date et heure de fin" type="datetime-local" value={until} onChange={e => setUntil(e.target.value)} />}
        {dur && <small>À l’échéance, la ressource et ses fichiers sont retirés automatiquement.</small>}
        <button>Publier</button>
      </form>
      <h3>Mes ressources</h3>
      {mine.length === 0 && <p>Tu n’as pas encore publié de ressource.</p>}
      {mine.map(r => (
        <div className="card" key={r.id}><b>{r.title}</b> <small className="cat">{r.kind}</small>
          <p><small>{r.suspended_at ? 'Suspendue par la modération' : r.expires_at && new Date(r.expires_at) < new Date() ? 'Expirée' : r.published ? 'Publiée' : 'Suspendue par toi'} · {stats[r.id]?.access_count ?? 0} accès · {stars(stats[r.id]?.avg_rating)}{stats[r.id]?.review_count ? ` (${stats[r.id].review_count} avis)` : ''}</small></p>
          {r.expires_at && <p><Countdown until={r.expires_at} /></p>}
          <div className="row">
            {!r.suspended_at && !(r.expires_at && new Date(r.expires_at) < new Date()) && <button className="secondary" onClick={() => void toggle(r)}>{r.published ? 'Suspendre' : 'Republier'}</button>}
            <button className="secondary" onClick={() => void remove(r)}>Supprimer</button>
          </div>
        </div>
      ))}
      <h3>Avis reçus</h3>
      {reviews.length === 0 && <p>Aucun avis pour le moment.</p>}
      {reviews.map(v => <div className="card" key={v.id}><b>{'★'.repeat(v.rating)}</b> <small>sur « {v.resources?.title} » par {v.profiles?.display_name ?? 'un membre'}, {new Date(v.created_at).toLocaleDateString('fr-FR')}</small>{v.comment && <p>{v.comment}</p>}</div>)}
    </>
  );
}
```

===== FICHIER : src/lib/errors.ts =====
```
// Traduit les messages techniques (Supabase, PostgreSQL, réseau) en phrases simples en français.
const MAP: [RegExp, string][] = [
  [/invalid login credentials/i, 'E-mail ou mot de passe incorrect.'],
  [/email not confirmed/i, 'Ton e-mail n’est pas encore confirmé. Ouvre le message reçu et clique sur le lien.'],
  [/user already registered|already been registered|email address has already|already exists.*email/i, 'Un compte existe déjà avec cet e-mail.'],
  [/password should be at least|weak.?password|password.*(too short|at least)/i, 'Le mot de passe est trop court : 8 caractères minimum.'],
  [/new password should be different/i, 'Choisis un mot de passe différent de l’ancien.'],
  [/invalid format|unable to validate email|valid email/i, 'Cette adresse e-mail n’est pas valide.'],
  [/rate limit|too many requests|security purposes|over_.*rate_limit/i, 'Trop de tentatives. Patiente quelques minutes avant de réessayer.'],
  [/signups? (not allowed|are disabled)/i, 'Les inscriptions sont fermées pour le moment.'],
  [/jwt expired|invalid jwt|refresh token|session.*(missing|expired)|not authenticated|auth session missing/i, 'Ta session a expiré. Reconnecte-toi.'],
  [/failed to fetch|networkerror|network request failed|load failed|fetch failed/i, 'Connexion impossible. Vérifie ton réseau et réessaie.'],
  [/violates row-level security|permission denied|not authorized|unauthorized|forbidden/i, 'Tu n’as pas le droit de faire cette action.'],
  [/komya_posts_body_len|komya_network_posts_body_len/i, 'Le texte doit faire entre 1 et 3 000 caractères.'],
  [/komya_posts_category/i, 'Choisis une catégorie dans la liste.'],
  [/komya_resources_free_only/i, 'Les ressources sont gratuites pour le moment.'],
  [/duplicate key|unique constraint|already exists/i, 'Cette action a déjà été faite.'],
  [/foreign key/i, 'Cet élément n’existe plus.'],
  [/null value in column "([a-z_]+)"/i, 'Le champ « $1 » est obligatoire.'],
  [/not-null/i, 'Un champ obligatoire est vide.'],
  [/value too long|too long for type/i, 'Un des textes est trop long.'],
  [/invalid input syntax for type ([a-z ]+)/i, 'La valeur saisie n’a pas le bon format (type attendu : $1).'],
  [/invalid input syntax/i, 'Une des informations saisies n’a pas le bon format.'],
  [/exceeded the maximum allowed size|payload too large|maximum allowed size/i, 'Fichier trop lourd : 1,5 Mo maximum.'],
  [/mime type|not supported|unsupported/i, 'Ce type de fichier n’est pas autorisé.'],
  [/bucket not found|object not found/i, 'Fichier introuvable.'],
  [/timeout|timed out/i, 'Le serveur met trop de temps à répondre. Réessaie.'],
];
const TECH = /\b(violates|constraint|relation|column|syntax|policy|function|schema|jwt|token|invalid|failed|unauthorized|forbidden|not found|error|exception|undefined|null|cannot|could not|unexpected|denied|duplicate|bucket|postgres|supabase|http|status|request)\b/i;
const ENGLISH = /\b(the|is|are|was|were|not|to|of|for|with|please|try|you|your|must|should|has|have|been)\b/i;

export function frError(e: unknown, fallback = 'Une erreur est survenue. Réessaie dans un instant.'): string {
  const msg = typeof e === 'string' ? e : e && typeof e === 'object' && 'message' in e ? String((e as { message: unknown }).message ?? '') : '';
  if (!msg.trim()) return fallback;
  // Violation de contrainte CHECK : on nomme la règle précise au lieu d'un message générique.
  const chk = msg.match(/check constraint "([a-z0-9_.]+)"/i);
  if (chk) return 'Information refusée par la règle « ' + chk[1] + ' ». Vérifie les champs du formulaire.';
  for (const [re, fr] of MAP) {
    const m = msg.match(re);
    if (m) return fr.replace(/\$1/g, m[1] ?? '');
  }
  if (TECH.test(msg)) return fallback;
  if (!/[àâçéèêëîïôûùüœ]/i.test(msg) && ENGLISH.test(msg)) return fallback;
  return msg;
}
```


===== FICHIER : src/components/PostComposer.tsx =====
```
import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';
import { MAX_FILE, MAX_FILES, MAX_LINKS, MAX_POST, compressImage, extOf, mimeOf, prettySize } from '../lib/image';
import { POST_CATS } from '../lib/format';

const FILE_EXTS = ['pdf', 'docx', 'xlsx', 'pptx', 'txt', 'csv'];

type ErrBox = { label: string; code: string; message: string; details: string; hint: string; where: string };

function toErrBox(label: string, where: string, e: unknown): ErrBox {
  const o = (e ?? {}) as { code?: string; message?: string; details?: string; hint?: string };
  return { label, where, code: o.code ?? '(non fourni)', message: o.message ?? '(non fourni)', details: o.details ?? '(non fourni)', hint: o.hint ?? '(non fourni)' };
}

export default function PostComposer({ userId, networkId, onPosted }: { userId: string; networkId: string | null; onPosted: () => void }) {
  const [draft, setDraft] = useState('');
  const [category, setCategory] = useState(POST_CATS[0]);
  const [files, setFiles] = useState<File[]>([]);
  const [links, setLinks] = useState<string[]>([]);
  const [linkInput, setLinkInput] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [errBoxes, setErrBoxes] = useState<ErrBox[]>([]);
  const [busy, setBusy] = useState(false);
  const photoRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function addPhotos(list: FileList | null) {
    if (!list) return;
    setError('');
    for (const f of Array.from(list)) {
      if (files.length >= MAX_FILES) { setError(MAX_FILES + ' fichiers au maximum par publication.'); break; }
      if (!f.type.startsWith('image/')) { setError('Choisis une photo (JPG, PNG ou WebP).'); continue; }
      try { const small = await compressImage(f); setFiles(prev => (prev.length < MAX_FILES ? [...prev, small] : prev)); }
      catch (e) { setError(frError(e)); }
    }
    if (photoRef.current) photoRef.current.value = '';
  }
  function addFiles(list: FileList | null) {
    if (!list) return;
    setError('');
    for (const f of Array.from(list)) {
      if (files.length >= MAX_FILES) { setError(MAX_FILES + ' fichiers au maximum par publication.'); break; }
      if (!FILE_EXTS.includes(extOf(f.name))) { setError('Formats acceptés : PDF, Word, Excel, PowerPoint, TXT, CSV.'); continue; }
      if (f.size > MAX_FILE) { setError('« ' + f.name + ' » est trop lourd (' + prettySize(f.size) + ') : 1,5 Mo maximum par fichier.'); continue; }
      setFiles(prev => (prev.length < MAX_FILES ? [...prev, f] : prev));
    }
    if (fileRef.current) fileRef.current.value = '';
  }
  function addLink() {
    const u = linkInput.trim();
    if (!u) return;
    if (!/^https?:\/\/\S+$/i.test(u)) { setError('Le lien doit commencer par http:// ou https://'); return; }
    if (links.length >= MAX_LINKS) { setError(MAX_LINKS + ' liens au maximum par publication.'); return; }
    setLinks([...links, u]); setLinkInput(''); setError('');
  }

  async function publish(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body || body.length > MAX_POST || busy) return;
    setBusy(true); setError(''); setNotice(''); setErrBoxes([]);
    const boxes: ErrBox[] = [];
    // RESTAURATION du flux v1.5 : les fichiers sont téléversés AVANT la création du post,
    // et le chemin de la première photo est écrit dans posts.image_path — le mécanisme
    // qui affiche les images depuis des mois (colonne encore utilisée par l'affichage).
    const uploaded: { name: string; path: string; mime: string }[] = [];
    for (const f of files) {
      const path = userId + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '-' + f.name.replace(/[^\w.-]/g, '_');
      const up = await supabase.storage.from('post-media').upload(path, f, { contentType: mimeOf(f.name) ?? f.type });
      console.log('[KOMYA upload] ' + f.name + ' → ' + path, '| error=', up.error, '| data=', up.data);
      if (up.error) {
        console.error('[KOMYA upload ERREUR BRUTE]', f.name, up.error);
        boxes.push(toErrBox('Upload de « ' + f.name + ' »', 'storage.from(\'post-media\').upload()', up.error));
        continue;
      }
      uploaded.push({ name: f.name, path, mime: mimeOf(f.name) ?? f.type });
    }
    const firstImage = uploaded.find(u => u.mime.startsWith('image/'));
    // Création du post, avec image_path si une photo a été téléversée (mécanisme historique).
    const { data, error: err, status: pstatus } = await supabase.from('posts')
      .insert({ body, author_id: userId, category, network_id: networkId, ...(firstImage ? { image_path: firstImage.path } : {}) })
      .select('id').single();
    console.log('[KOMYA post insert] status=' + pstatus, '| data=', data, '| error=', err);
    if (err || !data) { setBusy(false); setErrBoxes([toErrBox('Création de la publication', 'posts.insert()', err)]); return; }
    const postId = data.id as string;
    // post_attachments : enregistrement de chaque pièce jointe (nouvelle capacité, erreur brute si refus).
    let attached = 0;
    for (const u of uploaded) {
      const payload = { post_id: postId, path: u.path, name: u.name, mime: u.mime };
      const ins = await supabase.from('post_attachments').insert(payload).select('id').single();
      console.log('[KOMYA attachment insert] payload=', payload, '| status=' + ins.status, '| data=', ins.data, '| error=', ins.error);
      if (ins.error) { console.error('[KOMYA attachment insert ERREUR BRUTE]', ins.error); boxes.push(toErrBox('Enregistrement de « ' + u.name + ' »', 'post_attachments.insert()', ins.error)); continue; }
      attached++;
    }
    for (const l of links) {
      const { error: lerr } = await supabase.rpc('komya_add_post_link', { pid: postId, u: l });
      if (lerr) { console.error('[KOMYA link ERREUR BRUTE]', l, lerr); boxes.push(toErrBox('Lien « ' + l + ' »', 'rpc komya_add_post_link', lerr)); }
    }
    setBusy(false);
    if (boxes.length === 0) { setDraft(''); setFiles([]); setLinks([]); }
    else { setErrBoxes(boxes); setNotice('Publication créée avec ' + attached + ' pièce(s) jointe(s) sur ' + files.length + (firstImage ? '. La première photo est affichée via le mécanisme historique.' : '.')); }
    onPosted();
  }

  const left = MAX_POST - draft.length;
  return (
    <>
      <form className="card" onSubmit={e => void publish(e)}>
        <textarea aria-label="Nouvelle publication" placeholder="Que souhaitez-vous partager ?" value={draft} maxLength={MAX_POST} onChange={e => setDraft(e.target.value)} />
        <small role="status" style={{ color: left < 200 ? '#c0392b' : undefined }}>{draft.length} / 3 000 caractères</small>
        <select aria-label="Catégorie" value={category} onChange={e => setCategory(e.target.value)}>{POST_CATS.map(c => <option key={c}>{c}</option>)}</select>
        <div className="row">
          <label className="filebtn">📷 Photo<input ref={photoRef} className="sr" type="file" accept="image/*,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv" multiple onChange={e => void addPhotos(e.target.files)} /></label>
          <label className="filebtn">📎 Fichier<input ref={fileRef} className="sr" type="file" accept=".pdf,.docx,.xlsx,.pptx,.txt,.csv" multiple onChange={e => addFiles(e.target.files)} /></label>
        </div>
        <small>Les photos sont réduites automatiquement. Fichiers : 1,5 Mo maximum chacun, {MAX_FILES} au maximum. Les vidéos ne sont pas acceptées.</small>
        <div className="row">
          <input aria-label="Lien" placeholder="Ajouter un lien (https://…)" value={linkInput} onChange={e => setLinkInput(e.target.value)} />
          <button type="button" className="secondary" onClick={addLink}>Ajouter</button>
        </div>
        {files.map((f, i) => <p key={i}>{f.type.startsWith('image/') ? '🖼️' : '📎'} {f.name} <small>({prettySize(f.size)})</small> <button type="button" className="secondary" onClick={() => setFiles(files.filter((_, j) => j !== i))}>Retirer</button></p>)}
        {links.map((l, i) => <p key={l}>🔗 {l} <button type="button" className="secondary" onClick={() => setLinks(links.filter((_, j) => j !== i))}>Retirer</button></p>)}
        <button disabled={!draft.trim() || busy}>{busy ? 'Publication en cours…' : 'Publier'}</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      {errBoxes.length > 0 && (
        <div role="alert" style={{ border: '2px solid #c0392b', backgroundColor: '#fdecea', color: '#7f1d1d', borderRadius: 8, padding: 12, margin: '8px 0' }}>
          <b>⚠️ {errBoxes.length} erreur(s) lors de la publication</b>
          {notice && <p><small>{notice}</small></p>}
          {errBoxes.map((b, i) => (
            <div key={i} style={{ borderTop: '1px solid #f5c6cb', marginTop: 8, paddingTop: 8 }}>
              <b>{b.label}</b> <small>({b.where})</small>
              <p style={{ margin: '4px 0 0' }}><small><b>code :</b> {b.code}</small></p>
              <p style={{ margin: '2px 0 0' }}><small><b>message :</b> {b.message}</small></p>
              <p style={{ margin: '2px 0 0' }}><small><b>details :</b> {b.details}</small></p>
              <p style={{ margin: '2px 0 0' }}><small><b>hint :</b> {b.hint}</small></p>
            </div>
          ))}
          <button type="button" className="secondary" style={{ marginTop: 8 }} onClick={() => setErrBoxes([])}>Fermer</button>
        </div>
      )}
    </>
  );
}
```

===== FICHIER : src/components/Attachments.tsx =====
```
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

export function postMediaUrl(path: string): string {
  return supabase.storage.from('post-media').getPublicUrl(path).data.publicUrl;
}

type Attachment = {
  id: string;
  path: string | null;
  name: string | null;
  mime: string | null;
};

type Link = {
  id: string;
  url: string;
};

export default function Attachments({
  postId,
  legacyPath,
}: {
  postId: string;
  legacyPath?: string | null;
}) {
  const [files, setFiles] = useState<Attachment[]>([]);
  const [links, setLinks] = useState<Link[]>([]);
  const [legacy, setLegacy] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    async function load() {
      // Images + fichiers. IMPORTANT : kind peut être NULL (fichiers insérés sans kind) ;
      // 'kind != lien' en SQL exclut aussi les NULL, d'où le or(...) ci-dessous.
      const { data: attachments } = await supabase
        .from('post_attachments')
        .select('id,path,name,mime')
        .eq('post_id', postId)
        .or('kind.neq.link,kind.is.null');

      // Liens
      const { data: postLinks } = await supabase
        .from('post_attachments')
        .select('id,url')
        .eq('post_id', postId)
        .eq('kind', 'link');

      if (!mounted) return;

      setFiles((attachments ?? []) as Attachment[]);
      setLinks((postLinks ?? []) as Link[]);

      if (legacyPath) {
        setLegacy(postMediaUrl(legacyPath));
      }
    }

    void load();

    return () => {
      mounted = false;
    };
  }, [postId, legacyPath]);

  const images = files.filter(f => (f.mime ?? '').startsWith('image/'));
  const docs = files.filter(f => !(f.mime ?? '').startsWith('image/'));

  const allImages = legacy
    ? [{ id: 'legacy', path: '', name: '', mime: 'image/' }, ...images]
    : images;

  function icon(mime?: string | null) {
    const m = (mime ?? '').toLowerCase();
    if (m.includes('pdf')) return '📕';
    if (m.includes('word')) return '📘';
    if (m.includes('sheet') || m.includes('excel')) return '📗';
    if (m.includes('presentation') || m.includes('powerpoint')) return '📙';
    if (m.includes('text')) return '📄';
    if (m.includes('csv')) return '📊';
    return '📎';
  }

  if (allImages.length === 0 && docs.length === 0 && links.length === 0) return null;

  return (
    <div style={{ marginTop: 8 }}>
      {allImages.length > 0 && (
        <div
          style={{
            display: 'grid',
            gap: 4,
            gridTemplateColumns: allImages.length === 1 ? '1fr' : '1fr 1fr',
            borderRadius: 8,
            overflow: 'hidden',
          }}
        >
          {allImages.slice(0, 4).map(img => (
            <img
              key={img.id}
              src={img.id === 'legacy' ? legacy! : postMediaUrl(img.path!)}
              alt={img.name ?? ''}
              loading="lazy"
              style={{ width: '100%', maxHeight: 400, objectFit: 'cover' }}
            />
          ))}
        </div>
      )}

      {docs.map(file => (
        <a
          key={file.id}
          href={postMediaUrl(file.path!)}
          target="_blank"
          rel="noreferrer"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: 12,
            marginTop: 8,
            background: '#f5f5f5',
            borderRadius: 8,
            textDecoration: 'none',
            color: '#111',
          }}
        >
          <span style={{ fontSize: 22 }}>{icon(file.mime)}</span>
          <span>{file.name}</span>
        </a>
      ))}

      {links.map(link => (
        <a
          key={link.id}
          href={link.url}
          target="_blank"
          rel="noreferrer"
          style={{
            display: 'block',
            marginTop: 8,
            padding: 12,
            borderRadius: 8,
            background: '#eef6ff',
            color: '#2563eb',
            textDecoration: 'none',
            wordBreak: 'break-all',
          }}
        >
          🔗 {link.url}
        </a>
      ))}
    </div>
  );
}
```
