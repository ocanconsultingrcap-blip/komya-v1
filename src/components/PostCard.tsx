import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';
import ReportButton from './ReportButton';
import Attachments from './Attachments';
import Avatar from './Avatar';

export type Post = { id: string; category?: string; body: string; created_at: string; author_id: string; network_id?: string | null; image_path?: string | null; pinned?: boolean; profiles: { display_name: string; avatar_url?: string | null } | null };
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

export default function PostCard({ post, userId, onDelete, canModerate = false, initialCommentId = null }: { post: Post; userId: string; onDelete: (id: string) => void; canModerate?: boolean; initialCommentId?: string | null }) {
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
  const [sharePublic, setSharePublic] = useState(false);

  useEffect(() => {
    if (initialCommentId) void loadComments();
  }, [initialCommentId, post.id]);

  useEffect(() => {
    if (!initialCommentId || !comments) return;
    document.getElementById(`komya-comment-${initialCommentId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [comments, initialCommentId]);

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

  async function setPublicPreview(enabled: boolean): Promise<boolean> {
    setError('');
    const { data, error: err } = await supabase.rpc('komya_set_post_share_public', {
      p_post_id: post.id,
      p_enabled: enabled,
    });
    if (err) { setError(frError(err)); return false; }
    if (data !== true) { setError('Seul l’auteur peut modifier l’aperçu public de cette publication.'); return false; }
    setSharePublic(enabled);
    return true;
  }

  async function share() {
    const isInterview = post.category === 'Interview';
    if (!post.network_id && !isInterview && post.author_id === userId) {
      const { data: currentPreview, error: statusError } = await supabase.rpc('komya_set_post_share_public', {
        p_post_id: post.id,
        p_enabled: null,
      });
      if (statusError) {
        // Le lien reste partageable même avant l'application de la migration 0029.
        setError('L’aperçu public détaillé sera disponible après l’activation de cette option sur la base. Le lien peut tout de même être partagé.');
      } else if (currentPreview === true) {
        setSharePublic(true);
      } else {
        const confirmed = window.confirm(
          'Activer l’aperçu public ? Les 220 premiers caractères et la première image de cette publication pourront apparaître dans les aperçus de son lien (WhatsApp, Facebook, LinkedIn…).'
        );
        if (confirmed) await setPublicPreview(true);
      }
    }
    const route = post.network_id ? 'network-post' : 'post';
    const url = `${window.location.origin}/${route}/${encodeURIComponent(post.id)}`;
    const shareData = { title: isInterview ? `Interview de ${post.profiles?.display_name ?? 'un entrepreneur'}` : 'Publication KOMYA', text: post.body.substring(0, 100) + (post.body.length > 100 ? '...' : ''), url };

    const copyLink = async () => {
      if (!navigator.clipboard?.writeText) {
        setError('Le partage natif est indisponible et le presse-papiers n’est pas accessible dans ce navigateur.');
        return;
      }
      try {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      } catch {
        setError('Impossible de copier le lien. Vérifie les autorisations du navigateur.');
      }
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        await copyLink();
      }
    } else {
      await copyLink();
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
        {post.author_id === userId && !post.network_id && post.category !== 'Interview' && sharePublic && (
          <button className="secondary" onClick={() => void setPublicPreview(false)}>Désactiver l’aperçu public</button>
        )}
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
            <div key={parent.id} id={`komya-comment-${parent.id}`} style={{ marginBottom: 16 }}>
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
                  <div key={reply.id} id={`komya-comment-${reply.id}`} style={{ marginBottom: 8 }}>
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
