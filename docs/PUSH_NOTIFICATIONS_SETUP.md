# Notifications en arrière-plan KOMYA

Cette fonctionnalité utilise Web Push et le Service Worker PWA existant. Elle envoie une notification système lorsqu'une ligne est ajoutée à `public.notifications`, même si KOMYA n'est pas ouvert. Le clic ramène vers la publication, le commentaire, la ressource, le réseau ou la conversation concernée.

## Ce qui est prévu

- Abonnement distinct par appareil/navigateur, avec permission explicite de l'utilisateur.
- Enregistrement privé de l'endpoint et des clés de chiffrement dans `push_subscriptions`.
- Déclenchement asynchrone depuis Supabase après insertion d'une notification.
- Chiffrement Web Push AES-128-GCM et authentification VAPID côté serveur.
- Suppression automatique des abonnements expirés (réponses 404/410), via une RPC protégée par le secret partagé.
- Aucun accès public aux abonnements ni aux données privées des notifications.

## Préparer les clés

Sur une machine avec Node.js, exécuter :

```sh
node scripts/generate-vapid-keys.mjs
```

Conserver les valeurs générées dans un gestionnaire de secrets. Ne jamais ajouter la clé privée ou le secret de dispatch au dépôt.

## Variables Netlify à configurer (sans lancer de build)

Variables avec scope **Functions** :
- `VITE_SUPABASE_URL` (déjà configurée sur le site)
- `VITE_SUPABASE_ANON_KEY` (déjà configurée sur le site)
- `VAPID_PUBLIC_KEY`
- `VAPID_PRIVATE_KEY` (secret)
- `VAPID_SUBJECT`
- `PUSH_DISPATCH_SECRET` (secret)

Variable avec scope **Builds** :
- `VITE_VAPID_PUBLIC_KEY` (clé publique uniquement)

La clé publique VAPID doit être identique dans `VAPID_PUBLIC_KEY` et `VITE_VAPID_PUBLIC_KEY`.

## Migrations Supabase

Les migrations 0014 à 0023 créent les abonnements, les RPC d'aperçu, les deep links de commentaires, le sitemap public, les RPC de distribution Push, les garde-fous de visibilité et le durcissement des privilèges. Elles ont été appliquées au projet Supabase KOMYA.

- `0021_push_comment_deep_links` permet aux notifications historiques de commentaire d'ouvrir le commentaire exact lorsqu'une correspondance unique est trouvée.
- `0022_push_rpc_privileges_and_search_path` retire les droits API sur la fonction appelée uniquement par le trigger, réserve les deux RPC de distribution au rôle anon (appel serveur avec secret Vault), retire leur exécution au rôle authenticated et fixe un search_path vide pour les fonctions concernées.
- `0023_legacy_function_search_path_hardening` fixe également le search_path des fonctions historiques de lecture de message et de comptage de vues.

Les RPC de distribution restent techniquement visibles par le rôle anon car Netlify les appelle avec la clé anon. Leur exécution exige toutefois le secret partagé stocké dans Supabase Vault et comparé côté base. Les fonctions d'aperçu public restent accessibles volontairement en lecture limitée. Le contrôle Supabase signale encore plusieurs fonctions SECURITY DEFINER historiques et publiques : elles nécessitent une revue fonction par fonction, sans révocation globale qui risquerait de casser des fonctionnalités existantes.

## Configuration Vault après déploiement autorisé

Après avoir configuré les variables Netlify et déployé la fonction `push-dispatch` lors du déploiement autorisé, enregistrer les deux secrets dans Supabase Vault, en utilisant exactement le même `PUSH_DISPATCH_SECRET` que dans Netlify :

```sql
select vault.create_secret(
  'https://komya.netlify.app/.netlify/functions/push-dispatch',
  'komya_push_dispatch_url'
);

select vault.create_secret(
  'REMPLACER_PAR_PUSH_DISPATCH_SECRET',
  'komya_push_dispatch_secret'
);
```

Le trigger ne lance aucun appel si ces deux secrets ne sont pas présents. La fonction Netlify utilise les RPC sécurisées avec le secret partagé et la clé anon : aucune clé Service Role n'est nécessaire côté Netlify. Ne renseigner les secrets Vault qu'après que la fonction Netlify existe, pour éviter des appels vers une fonction absente.

## Compatibilité et activation

- L'utilisateur active les notifications depuis l'écran Notifications de KOMYA.
- HTTPS est requis.
- Android/Chrome prend en charge les notifications Web Push. Sur iPhone/iPad, Web Push est pris en charge sur les versions récentes d'iOS/iPadOS pour les applications ajoutées à l'écran d'accueil.
- L'activation doit être faite séparément sur chaque appareil et navigateur.
- L'abonnement est lié au compte KOMYA connecté : si le navigateur conserve un abonnement créé sous un autre compte, l'application le détache avant d'enregistrer le nouvel abonnement.
- Les notifications internes dans KOMYA continuent de fonctionner même si les notifications système sont désactivées.

## Aperçus sociaux et sitemap

- `komya_public_resource_preview` renvoie uniquement le titre et le résumé des ressources publiques.
- `komya_public_post_preview` renvoie le texte et les métadonnées minimales des interviews publiées hors réseau et des publications de réseaux publics. Les autres publications globales et les réseaux privés ne sont pas exposés, afin de respecter leur visibilité.
- `komya_public_sitemap` alimente `/sitemap.xml` avec les ressources et publications publiables.
- Les routes `/post/:id`, `/network-post/:id` et `/resource/:id` sont réécrites vers le rendu serveur des aperçus Open Graph et Twitter.

## Aperçus des ressources

Le RPC `komya_public_resource_preview` ne renvoie que le titre et le résumé des ressources publiées, non suspendues et non expirées. Il ne renvoie ni contenu, ni fichiers, ni liens, ni prix. La fonction d'aperçu Netlify utilise la clé anon et ce RPC ; elle n'a plus besoin de la clé service role pour cette lecture.

## État du déploiement et tests

Aucun déploiement Netlify n'a été lancé pour ces changements. Les migrations Supabase sont appliquées. Les variables VAPID ne sont pas enregistrées dans Netlify et les secrets Vault ne sont volontairement pas créés avant le déploiement de la fonction. La table `push_subscriptions` ne contient actuellement aucun abonnement. Les notifications Push restent donc préparées, mais non activées.

La vérification des privilèges après les migrations 0022 et 0023 confirme que :
- la fonction de trigger n'est plus exécutable par anon ou authenticated ;
- les deux RPC serveur sont exécutables par anon (avec secret) et non par authenticated ;
- les six fonctions liées aux aperçus et à Push, ainsi que les deux fonctions historiques durcies, ont un search_path vide ;
- les fonctions d'aperçu public restent accessibles comme prévu.

Le build complet de la branche n'a pas été exécuté pendant cette étape. Le workflow GitHub disponible ne s'exécute automatiquement que sur `main` et son déclenchement manuel n'a pas été utilisé afin de ne pas modifier la branche de génération. Le fichier `build-single.log` présent dans le dépôt correspond à un build antérieur et ne prouve pas le build du commit courant.
