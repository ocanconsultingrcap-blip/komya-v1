# Notifications en arrière-plan et partage KOMYA

## Architecture retenue

Le dispatcher Web Push est prévu comme **Supabase Edge Function** `push-dispatch`, et non comme fonction Netlify. Le nouveau site Netlify `komya` est actuellement protégé par SSO pour tous ses déploiements. Un appel serveur-à-serveur lancé par Supabase ne dispose pas d'une session SSO Netlify.

Le flux prévu est le suivant :

1. Une notification est créée dans `public.notifications`.
2. Le trigger `komya_notification_push` lit l'URL et le secret dans Supabase Vault.
3. `pg_net` appelle l'Edge Function Supabase.
4. L'Edge Function vérifie le secret partagé, puis appelle `komya_get_push_delivery` pour récupérer la notification et les abonnements de son destinataire.
5. Elle chiffre le message au format Web Push (ECDH, HKDF, AES-128-GCM), le signe avec VAPID, puis l'envoie au service push du navigateur.
6. Le Service Worker affiche la notification. Le clic ouvre la destination correspondante dans KOMYA.

Le dispatcher ne nécessite pas de clé Supabase Service Role. Les appels sortants vers un endpoint push sont limités aux hôtes des fournisseurs de Push reconnus et les redirections HTTP sont refusées.

## État réel vérifié — 24 décembre 2026

- La table `push_subscriptions`, ses politiques RLS, le trigger `komya_notification_push` et les RPC de distribution sont présents.
- Les extensions Vault et `pg_net` sont présentes.
- La fonction Edge `push-dispatch` existe dans la branche GitHub, mais **n'est pas déployée** dans le projet Supabase.
- Aucun appareil n'est enregistré dans `push_subscriptions`.
- Les secrets Vault `komya_push_dispatch_url` et `komya_push_dispatch_secret` sont absents.
- Les clés VAPID ne sont pas configurées.
- Le nouveau site Netlify `komya` (ID `e4780fa5-5087-461b-a664-f54a2c12d907`) n'a aucun déploiement et aucune variable d'environnement enregistrée.
- Aucune activation Push réelle ne peut donc être considérée comme terminée. L'architecture et le code sont préparés, pas le service en production.

## Procédure d'activation — à exécuter au moment de la mise en service

1. Générer une paire VAPID avec `node scripts/generate-vapid-keys.mjs`. Conserver la clé privée hors de Git et du navigateur.
2. Déployer `supabase/functions/push-dispatch/index.ts` avec son fichier `crypto.ts` comme Edge Function `push-dispatch`, avec `verify_jwt=false`. Le handler vérifie lui-même l'en-tête `x-komya-push-secret`.
3. Configurer les secrets de l'Edge Function : `PUSH_DISPATCH_SECRET`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`. Vérifier la disponibilité des variables Supabase standard `SUPABASE_URL` et de la clé API publique utilisée par les RPC.
4. Créer dans Vault :
   - `komya_push_dispatch_url` = `https://vdymplwbjlmulakcjqyh.supabase.co/functions/v1/push-dispatch`
   - `komya_push_dispatch_secret` = exactement la même valeur que `PUSH_DISPATCH_SECRET`.
5. Configurer les variables Netlify au moment du raccordement du site :
   - Scope **Build** : `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (clé publishable), `VITE_VAPID_PUBLIC_KEY`.
   - Scope **Functions** : `SUPABASE_URL`, `SUPABASE_ANON_KEY` (ou `VITE_SUPABASE_ANON_KEY`) pour les fonctions d'aperçu et de sitemap.
   - Scope **Functions uniquement**, avant de rendre le bucket privé : `SUPABASE_SECRET_KEY` ou `SUPABASE_SERVICE_ROLE_KEY`, pour signer les URL d'images d'aperçu des publications.
6. Ne jamais exposer une clé privée VAPID, une clé Supabase serveur ou le secret de dispatch dans une variable `VITE_*`, dans le bundle navigateur ou dans Git.
7. Une fois le client publié et les paramètres nécessaires configurés, demander le consentement Push sur un appareil réel.
8. Tester la réception application fermée, le renouvellement des abonnements, le nettoyage des endpoints expirés et la navigation depuis chaque notification : publication, commentaire, ressource, conversation, réseau et profil.

## Aperçus publics et partage

- `komya_public_resource_preview` renvoie le titre et le résumé d'une ressource publiée, non suspendue et non expirée.
- `komya_public_post_preview` permet les aperçus d'interviews publiques, de publications de réseaux publics et, après migration 0029, des publications ordinaires explicitement rendues partageables par leur auteur.
- Les publications non partagées et les réseaux privés ne doivent pas livrer leurs métadonnées aux robots d'aperçu.
- Les aperçus de publications peuvent utiliser une image issue du bucket `post-media`. Tant que ce bucket est public, l'URL publique est utilisée. Après migration 0030, la fonction Netlify doit disposer d'une clé serveur dans son scope Functions pour produire une URL signée.
- Les images de l'application sont lues via les mécanismes de contrôle prévus par les politiques Storage et les URL signées.
- `/sitemap.xml` est alimenté par la RPC publique `komya_public_sitemap`.

## Migrations Supabase restant à appliquer

L'historique distant est à jour jusqu'à la migration 0028.

- **0029 — partage public facultatif** : ajoute `posts.share_public`, la RPC de réglage du partage et adapte les aperçus et le sitemap. Elle n'est pas appliquée. Le bouton côté client ne peut fonctionner correctement avant cette migration.
- **0030 — bucket privé** : rend `post-media` privé. Elle n'est pas appliquée ; le bucket est encore public. Ne l'appliquer qu'après publication du client compatible avec les URL signées et configuration de la clé serveur Netlify.

Ne pas appliquer 0030 avant que le client publié et la fonction d'aperçu sachent lire les images privées. Aucun objet ne doit être supprimé ou déplacé pendant ce changement.

## Accès public du nouveau site Netlify

Le projet Netlify `komya` exige actuellement une connexion SSO d'équipe pour tous les déploiements. Les visiteurs qui ne font pas partie de l'équipe ne peuvent donc pas accéder au site et les robots WhatsApp, Facebook, LinkedIn et autres ne peuvent pas lire les balises Open Graph. C'est un blocage de lancement public indépendant du Push.

Aucun paramètre d'accès n'a été modifié. Une décision sur la politique d'accès est nécessaire avant la publication publique.

## Branche et livraison

Le code complet préparé se trouve sur `feature/komya-background-push-no-deploy`. La branche `app` est l'ancienne base applicative. La branche `main` n'est pas la branche de livraison à sélectionner par défaut. La PR #14 existante concerne une ancienne branche (`feature/notifications-deep-links`) et ne représente pas la branche de travail actuelle.

Le workflow GitHub de contrôle (build, tests Node, vérification Deno et syntaxe JS) était vert avant les dernières corrections de durcissement. Le nouveau passage CI doit valider ces dernières modifications avant de considérer le code prêt.

## Sécurité — observations

L'analyse Supabase signale 68 fonctions `SECURITY DEFINER` accessibles aux utilisateurs connectés et cinq accessibles à `anon`. Ces alertes génériques ne signifient pas automatiquement qu'il s'agit de failles : les fonctions doivent être examinées selon leur usage et leurs contrôles d'autorisation. Ne pas révoquer les permissions en bloc, certaines fonctions étant utilisées par l'application et les politiques RLS.

Les cinq fonctions accessibles à `anon` ont été identifiées :
- `komya_get_push_delivery` et `komya_delete_expired_push_subscription` : accès serveur protégé par comparaison avec un secret stocké dans Vault ; en l'absence du secret, les fonctions échouent de façon fermée.
- `komya_public_post_preview`, `komya_public_resource_preview` et `komya_public_sitemap` : endpoints publics qui ne doivent exposer que le contenu public décrit ci-dessus.

Le schéma `public` n'autorise pas `anon` ou `authenticated` à créer de nouveaux objets. Supabase signale également que la protection des mots de passe compromis est désactivée ; ce paramètre Auth reste à examiner avant une ouverture publique.

## Limites de validation

Le build et les tests automatisés ne remplacent pas les essais d'un vrai appareil et d'un navigateur. Les notifications Push, les aperçus sociaux sur WhatsApp/Facebook/LinkedIn et les liens d'images après passage en bucket privé devront être testés après une publication autorisée.

**Aucune migration, aucun déploiement Netlify ou Supabase, aucun raccordement GitHub/Netlify, aucune modification des variables ou paramètres d'accès n'est exécuté dans cette phase.**
