# KOMYA V1

KOMYA est une application web communautaire construite avec React, TypeScript, Vite, Supabase et Netlify.

## Modules présents

- Authentification et profils.
- Fil de publications, commentaires, réactions et partage.
- Réseaux publics et privés.
- Ressources et espace prestataire.
- Messages privés et notifications internes.
- Défis, modération, signalements et avis.
- Stockage Supabase, pièces jointes et expiration des ressources.
- Statistiques et administration.

Le site de production est accessible à l'adresse https://komya-1.netlify.app/.

## Développement local

1. Installer Node.js 22 ou une version compatible.
2. Copier `.env.example` vers `.env.local`.
3. Renseigner `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` avec les valeurs publiques du projet.
4. Installer les dépendances : `npm install`.
5. Démarrer : `npm run dev`.
6. Vérifier la compilation : `npm run build`.
7. Lancer les tests ciblés : `node --test scripts/tests/*.test.mjs`.

Ne jamais exposer une clé Service Role, une clé secrète Supabase ou une clé privée VAPID dans le navigateur ou dans le dépôt.

## Travail en cours

La branche `feature/komya-background-push-no-deploy` regroupe les améliorations de partage, d'aperçus sociaux, de navigation profonde, de filtres, de sitemap et de notifications Push.

La vérification GitHub Actions de cette branche est passée : compilation TypeScript/Vite, tests de métadonnées et Web Push, vérification syntaxique des fonctions Netlify et du Service Worker.

La branche n'est pas fusionnée. La PR #14 reste en brouillon. Aucun déploiement de production ou de prévisualisation n'est autorisé sans validation explicite.

## Documentation

- `docs/PUSH_NOTIFICATIONS_SETUP.md` : configuration différée des notifications Push, des aperçus et des migrations Storage.
- `docs/DEPLOYMENT_CHECKLIST.md` : état réel et conditions de validation avant publication.
- `docs/ARCHITECTURE.md` : architecture générale.
