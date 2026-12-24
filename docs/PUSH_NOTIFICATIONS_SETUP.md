# Notifications en arrière-plan KOMYA

Cette fonctionnalité utilise Web Push et le Service Worker PWA existant. Elle envoie une notification système lorsqu'une ligne est ajoutée à `public.notifications`, même si KOMYA n'est pas ouvert. Le clic ramène vers la publication, la ressource ou la conversation concernée.

## Ce qui est prévu

- Abonnement distinct par appareil/navigateur, avec permission explicite de l'utilisateur.
- Enregistrement privé de l'endpoint et des clés de chiffrement dans `push_subscriptions`.
- Déclenchement asynchrone depuis Supabase après insertion d'une notification.
- Chiffrement Web Push AES-128-GCM et authentification VAPID côté serveur.
- Suppression automatique des abonnements expirés (réponses 404/410).
- Aucun accès public aux abonnements ni aux données privées des notifications.

## Préparer les clés

Sur une machine avec Node.js, exécuter :

```sh
node scripts/generate-vapid-keys.mjs
```

Conserver les valeurs générées dans un gestionnaire de secrets. Ne jamais ajouter la clé privée ou le secret de dispatch au dépôt.

## Variables Netlify à configurer (sans lancer de build)

Variables avec scope **Functions** :
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` (secret serveur uniquement)
- `VAPID_PUBLIC_KEY`
- `VAPID_PRIVATE_KEY` (secret)
- `VAPID_SUBJECT`
- `PUSH_DISPATCH_SECRET` (secret)

Variable avec scope **Builds** :
- `VITE_VAPID_PUBLIC_KEY` (clé publique uniquement)

La clé publique VAPID doit être identique dans `VAPID_PUBLIC_KEY` et `VITE_VAPID_PUBLIC_KEY`.

## Migration Supabase

La migration `0014_push_notifications_and_public_previews.sql` crée les abonnements et le RPC d'aperçu minimal. Elle ajoute aussi le trigger qui appelle la fonction Netlify. Elle n'est pas exécutée automatiquement par le dépôt.

Après application explicite de la migration, enregistrer les deux secrets dans Supabase Vault, en utilisant exactement le même `PUSH_DISPATCH_SECRET` que dans Netlify :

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

Le trigger ne lance aucun appel si ces deux secrets ne sont pas présents.

## Compatibilité et activation

- L'utilisateur active les notifications depuis l'écran Notifications de KOMYA.
- HTTPS est requis.
- Android/Chrome prend en charge les notifications Web Push. Sur iPhone/iPad, Web Push est pris en charge sur les versions récentes d'iOS/iPadOS pour les applications ajoutées à l'écran d'accueil.
- L'activation doit être faite séparément sur chaque appareil et navigateur.
- Les notifications internes dans KOMYA continuent de fonctionner même si les notifications système sont désactivées.

## Aperçus des ressources

Le RPC `komya_public_resource_preview` ne renvoie que le titre et le résumé des ressources publiées, non suspendues et non expirées. Il ne renvoie ni contenu, ni fichiers, ni liens, ni prix. La fonction d'aperçu Netlify utilise la clé anon et ce RPC ; elle n'a plus besoin de la clé service role pour cette lecture.

## État du déploiement

Aucun déploiement Netlify n'est requis pour préparer ces changements. La migration Supabase et les variables d'environnement restent à activer séparément avant de rendre les notifications push opérationnelles.
