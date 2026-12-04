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
