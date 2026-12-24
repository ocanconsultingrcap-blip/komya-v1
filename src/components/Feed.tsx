import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';
import { callFn } from '../lib/functions';
import PostCard from './PostCard';
import Lives from './Lives';
import type { Post } from './PostCard';
import { POST_CATS } from '../lib/format';

const PAGE = 20;

export default function Feed({ userId, staff = false, onGo, initialPost, initialCommentId, onClearInitialPost }: { userId: string; staff?: boolean; onGo?: (tab: 'publier' | 'challenges' | 'resources') => void; initialPost?: string | null; initialCommentId?: string | null; onClearInitialPost?: () => void }) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [more, setMore] = useState(true);
  const [category, setCategory] = useState('Toutes');

  const load = useCallback(async (offset: number) => {
    setLoading(true);
    let query = supabase.from('posts').select('id,body,created_at,author_id,category,pinned,views,image_path,share_public,profiles!posts_author_id_fkey(display_name,avatar_url)').is('deleted_at', null).is('network_id', null);
    if (category !== 'Toutes') query = query.eq('category', category);
    const { data, error: err } = await query.order('pinned', { ascending: false }).order('created_at', { ascending: false }).range(offset, offset + PAGE - 1);
    setLoading(false);
    if (err) { setError(frError(err)); return; }
    const rows = (data ?? []) as unknown as Post[];
    setPosts(prev => (offset === 0 ? rows : [...prev, ...rows]));
    setMore(rows.length === PAGE);
  }, [category]);
  useEffect(() => {
    if (!initialPost) { void load(0); return; }
    let active = true;
    setLoading(true); setError('');
    void supabase.from('posts')
      .select('id,body,created_at,author_id,category,pinned,views,image_path,share_public,profiles!posts_author_id_fkey(display_name,avatar_url)')
      .eq('id', initialPost).is('deleted_at', null).maybeSingle()
      .then(({ data, error: err }) => {
        if (!active) return;
        setLoading(false); setMore(false);
        if (err) setError(frError(err));
        else if (!data) { setPosts([]); setError('Cette publication est introuvable ou n’est plus accessible.'); }
        else setPosts([data as unknown as Post]);
      });
    return () => { active = false; };
  }, [load, initialPost]);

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
      {!initialPost && <div className="chips" aria-label="Filtrer les publications">
        {['Toutes', ...POST_CATS].map(item => <button key={item} className={category === item ? 'on' : 'secondary'} aria-pressed={category === item} onClick={() => { setCategory(item); setPosts([]); setMore(true); }}>{item}</button>)}
      </div>}
      {error && <p className="error" role="alert">{error}</p>}
      {initialPost && <button className="secondary" onClick={() => onClearInitialPost?.()}>← Retour à l’accueil</button>}
      {posts.map(p => <PostCard key={p.id} post={p} userId={userId} canModerate={staff} initialCommentId={initialCommentId} onDelete={id => void remove(id)} />)}
      {!loading && posts.length === 0 && !error && <p>Aucune publication pour le moment. Appuie sur ➕ Publier pour lancer la conversation.</p>}
      {loading && <p>Chargement…</p>}
      {more && !loading && posts.length > 0 && <button className="secondary" onClick={() => void load(posts.length)}>Voir plus</button>}
    </>
  );
}
