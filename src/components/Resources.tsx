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
