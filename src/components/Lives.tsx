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
