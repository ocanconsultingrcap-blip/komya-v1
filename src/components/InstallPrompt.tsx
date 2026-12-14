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
