import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles.css';

// Capture TÔT de l'événement d'installation PWA : il ne se déclenche qu'une fois,
// souvent avant le montage de React. On le garde pour le bouton « Installer ».
type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
(window as unknown as { __komyaBip?: BIPEvent | null }).__komyaBip = null;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  (window as unknown as { __komyaBip?: BIPEvent | null }).__komyaBip = e as BIPEvent;
  window.dispatchEvent(new Event('komya-bip'));
});
window.addEventListener('appinstalled', () => {
  (window as unknown as { __komyaBip?: BIPEvent | null }).__komyaBip = null;
  window.dispatchEvent(new Event('komya-bip'));
});

ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => undefined); });
}
