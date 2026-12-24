# Notifications en arrière-plan et partage KOMYA

## Notifications Push : architecture retenue

Le service d'envoi est une **Supabase Edge Function** nommée `push-dispatch`, et non une fonction Netlify. Le nouveau projet Netlify KOMYA exige actuellement une connexion d'équipe/SSO pour tous les déploiements. Une requête serveur-à-serveur émise par Supabase ne dispose pas de cette session : le dispatcher Netlify ne peut donc pas être le point d'entrée fiable tant que cette protection reste active.

Le flux retenu est :

1. Une notification est insérée dans `public.notifications`.
2. Le trigger Supabase `komya_notification_push` lit l'URL et le secret dans Vault.
3. `pg_net` appelle directement `https://vdymplwbjlmulakcjqyh.supabase.co/functions/v1/push-dispatch`.
4. La Edge Function vérifie le secret partagé, récupère la notification et les abonnements par les RPC `komya_get_push_delivery` et `komya_delete_expired_push_subscription`.
5. Elle chiffre le message Web Push (ECDH + HKDF + AES-128-GCM), le signe avec VAPID et l'envoie au service push du navigateur.
6. Le Service Worker affiche l'alerte. Un clic ouvre la publication, le commentaire, la ressource, la conversation, le réseau ou le profil concerné.

Cette architecture ne nécessite pas d'ouvrir le site Netlify au public et n'utilise pas de clé Service Role dans le dispatcher.

## État vérifié en base

- `push_subscriptions` existe et RLS est activée.
- Le trigger `komya_notification_push` est présent.
- `pg_net` et Vault sont installés.
- Les RPC de livraison et de suppression des abonnements expirés existent.
- Aucun appareil n'est encore abonné.
- Les secrets Vault `komya_push_dispatch_url` et `komya_push_dispatch_secret` sont absents. Le trigger ne fait donc actuellement aucun appel sortant.

## Activation future — après autorisation

1. Déployer `supabase/functions/push-dispatch/index.ts` comme Edge Function `push-dispatch` avec `verify_jwt=false`. Le handler vérifie lui-même `x-komya-push-secret` à chaque requête.
2. Ajouter les secrets de fonction Supabase : `PUSH_DISPATCH_SECRET`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`. Vérifier que `SUPABASE_URL` et une clé API publique sont disponibles dans l'environnement Edge.
3. Générer les clés avec `node scripts/generate-vapid-keys.mjs`. La clé privée et le secret de dispatch ne doivent jamais être ajoutés à GitHub ni au navigateur.
4. Créer dans Vault :
   - `komya_push_dispatch_url` = `https://vdymplwbjlmulakcjqyh.supabase.co/functions/v1/push-dispatch`
   - `komya_push_dispatch_secret` = la même valeur que `PUSH_DISPATCH_SECRET`.
5. Configurer le nouveau site Netlify (aucune variable n'y est actuellement enregistrée) :
   - **Builds** : `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (clé publishable), `VITE_VAPID_PUBLIC_KEY`.
   - **Functions** : `SUPABASE_URL`, `SUPABASE_ANON_KEY` (ou `VITE_SUPABASE_ANON_KEY`) pour les aperçus et le sitemap.
   - **Functions, avant migration 0030** : ajouter `SUPABASE_SECRET_KEY` (clé secrète serveur) pour générer les URL signées des images après le passage du bucket `post-media` en privé.
   - Ne jamais mettre une clé secrète Supabase, la clé privée VAPID ou le secret Push dans les variables Build ou dans le code navigateur.
6. Ajouter uniquement la clé publique VAPID `VITE_VAPID_PUBLIC_KEY` à l'environnement de build, puis publier une fois autorisé. L'application demandera le consentement à chaque utilisateur/appareil.
7. Tester un abonnement réel, une notification de test, le clic sur chaque type de destination et la suppression d'un endpoint expiré.

Aucune de ces étapes d'activation n'est exécutée pendant la préparation.

## Aperçus sociaux

- `komya_public_resource_preview` ne renvoie que le titre et le résumé d'une ressource publiée, non suspendue et non expirée.
- `komya_public_post_preview` expose les interviews, les publications des réseaux publics et les publications ordinaires dont l'auteur a explicitement activé l'aperçu public.
- Les publications ordinaires privées et les réseaux privés reçoivent des métadonnées génériques.
- Les aperçus de publications utilisent une URL publique de `post-media` tant que le bucket est public. Après migration 0030, la fonction Netlify utilise une URL signée côté serveur.
- Les médias affichés dans l'application sont lus via des URLs signées après vérification des droits.
- Les ressources n'ont actuellement pas d'image de couverture ; l'icône KOMYA sert d'image de repli.
- `/sitemap.xml` est alimenté par la RPC publique.

## Accès public du nouveau projet Netlify

Le projet Netlify `komya` est actuellement protégé par une connexion d'équipe/SSO pour **tous les déploiements**. Tant que cette règle reste active, les visiteurs qui ne font pas partie de l'équipe ne pourront pas ouvrir l'application. Les robots de WhatsApp, Facebook, LinkedIn et autres services de prévisualisation ne pourront pas non plus atteindre les fonctions Netlify qui génèrent les balises Open Graph.

C'est un **blocage de mise en ligne publique**, distinct des notifications push. Il faudra une décision explicite sur la politique d'accès avant publication. Aucun réglage n'a été modifié.

## Branche de livraison

Le code complet de l'application est actuellement sur `feature/komya-background-push-no-deploy`. Cette branche est **133 commits en avance sur `main`** ; la branche `main` ne contient actuellement ni `package.json`, ni `src/App.tsx`, ni `netlify.toml`.

Ne pas connecter Netlify en choisissant automatiquement `main` : le build échouerait car le projet n'y est pas présent. Avant la mise en ligne, il faudra soit choisir explicitement la branche de travail comme branche de production, soit préparer et valider une fusion vers `main`. Aucune PR ni fusion n'a été créée.

## Migrations restant à traiter avant publication

Les migrations de sécurité et de partage jusqu'à `0028` sont enregistrées dans l'historique Supabase.

- **0029 — non appliquée** : ajoute le partage public facultatif des publications ordinaires. Le bouton de partage public et l'aperçu correspondant sont déjà préparés dans le code, mais ils ne peuvent fonctionner ensemble qu'après application de la migration. À appliquer avant la publication du client.
- **0030 — non appliquée** : rend le bucket `post-media` privé. À appliquer seulement après publication du client et configuration de `SUPABASE_SECRET_KEY` dans le scope Functions de Netlify, puis vérification des aperçus signés. Ne pas l'appliquer avant.
- Le bucket `post-media` est encore public dans la base vérifiée. Aucun objet n'a été déplacé ou supprimé.

## Sécurité et qualité à revoir

- Les tables `notifications` et `push_subscriptions` ont RLS activée.
- Les RPC de push sont protégées par le secret partagé dans Vault et leurs droits sont restreints à `anon` pour l'appel serveur sans JWT.
- Supabase signale encore des fonctions `SECURITY DEFINER` accessibles à anon ou authenticated ; elles doivent être examinées individuellement. Ne pas révoquer globalement les fonctions utilisées par l'application.
- La protection contre les mots de passe compromis est désactivée ; 38 clés étrangères sont signalées sans index dédié et huit index comme inutilisés. Ces points ne sont pas déclarés corrigés.

## Limites de la préparation

La compilation de production et les tests automatisés de la branche passent sur GitHub Actions. Les tests réels sur navigateur/appareil et les aperçus WhatsApp, Facebook, Messenger, Telegram et LinkedIn exigent une version publiée autorisée.

Aucun déploiement Netlify (Deploy Preview inclus), aucune fusion, aucune migration Supabase et aucun changement des paramètres d'accès ne sont autorisés pendant cette phase.
