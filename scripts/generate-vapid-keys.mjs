import { createECDH, randomBytes } from 'node:crypto';

const ecdh = createECDH('prime256v1');
ecdh.generateKeys();
const publicKey = ecdh.getPublicKey(undefined, 'uncompressed').toString('base64url');
const privateKey = ecdh.getPrivateKey().toString('base64url');
const dispatchSecret = randomBytes(32).toString('base64url');

console.log([
  '# Clé publique à placer dans VITE_VAPID_PUBLIC_KEY et VAPID_PUBLIC_KEY',
  `VITE_VAPID_PUBLIC_KEY=${publicKey}`,
  `VAPID_PUBLIC_KEY=${publicKey}`,
  '',
  '# Clé privée : Netlify, scope Functions uniquement',
  `VAPID_PRIVATE_KEY=${privateKey}`,
  'VAPID_SUBJECT=https://komya-1.netlify.app',
  '',
  '# Même valeur dans Netlify (Functions) et Supabase Vault',
  `PUSH_DISPATCH_SECRET=${dispatchSecret}`,
].join('\n'));
