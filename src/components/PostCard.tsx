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
