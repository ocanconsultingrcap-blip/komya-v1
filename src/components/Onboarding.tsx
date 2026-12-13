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
