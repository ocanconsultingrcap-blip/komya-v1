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
  useEffect(() => { setOpen(initialResource); }, [initialResource]);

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
    const url = `${window.location.origin}/resource/${encodeURIComponent(r.id)}`;
    if (navigator.share) {
      try { await navigator.share({ title: r.title, text: r.summary ?? 'Ressource KOMYA', url }); return; }
      catch (err) { if (err instanceof DOMException && err.name === 'AbortError') return; }
    }
    await copyResourceLink(r);
  }

  async function copyResourceLink(r: Resource) {
    const url = `${window.location.origin}/resource/${encodeURIComponent(r.id)}`;
    try { await navigator.clipboard.writeText(url); setInfo('Lien de la ressource copié !'); }
    catch { setInfo(url); }
    window.setTimeout(() => setInfo(''), 4000);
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
      {favItems.map(r => <ResourceCard key={r.id} r={r} fav={true} onFav={() => void toggleFav(r.id)} onOpen={() => { setOpen(r.id); window.history.pushState({}, '', '/resource/' + encodeURIComponent(r.id)); }} onShare={() => void shareExternal(r)} onCopy={() => void copyResourceLink(r)} KIND_LABEL={KIND_LABEL} KIND_ICON={KIND_ICON} />)}

      <h4>Tout le catalogue</h4>
      {shown.length === 0 && <p>Aucune ressource dans cette catégorie pour le moment.</p>}
      {shown.filter(r => !favs.includes(r.id)).map(r => <ResourceCard key={r.id} r={r} fav={false} onFav={() => void toggleFav(r.id)} onOpen={() => { setOpen(r.id); window.history.pushState({}, '', '/resource/' + encodeURIComponent(r.id)); }} onShare={() => void shareExternal(r)} onCopy={() => void copyResourceLink(r)} KIND_LABEL={KIND_LABEL} KIND_ICON={KIND_ICON} />)}
    </>
  );
}

function ResourceCard({ r, fav, onFav, onOpen, onShare, onCopy, KIND_LABEL, KIND_ICON }: {
  r: Resource; fav: boolean; onFav: () => void; onOpen: () => void; onShare: () => void; onCopy: () => void;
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
        <button className="secondary" aria-label="Partager" onClick={onShare}>Partager</button>
        <button className="secondary" aria-label="Copier le lien de la ressource" onClick={onCopy}>Copier le lien</button>
      </div>
    </article>
  );
}
