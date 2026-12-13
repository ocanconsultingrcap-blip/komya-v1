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
