# Notifications en arrière-plan et partage KOMYA

## Notifications Push

KOMYA utilise Web Push avec son Service Worker PWA. Une insertion dans `public.notifications` déclenche un envoi asynchrone par la fonction Netlify `push-dispatch`. Le clic ouvre directement la destination : publication, commentaire, ressource, conversation, réseau ou profil.

Les notifications Push sont préparées mais ne sont pas actives en production jusqu'à la configuration des clés VAPID et des deux secrets Vault, puis une publication explicitement autorisée. Chaque appareil nécessite un consentement explicite ; les abonnements sont liés au compte et protégés par RLS.

## Configuration différée après autorisation

Générer les clés avec `node scripts/generate-vapid-keys.mjs`.

Netlify — scope **Functions** :
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` (secret serveur, requis uniquement lorsque le bucket `post-media` sera rendu privé par 0029 ; jamais exposé au navigateur)
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VAPID_PUBLIC_KEY`
- `VAPID_PRIVATE_KEY` (secret)
- `VAPID_SUBJECT`
- `PUSH_DISPATCH_SECRET` (secret)

Netlify — scope **Builds** :
- `VITE_VAPID_PUBLIC_KEY` (clé publique uniquement)

Supabase Vault, après publication autorisée de la fonction :
- `komya_push_dispatch_url` : URL de `/.netlify/functions/push-dispatch`
- `komya_push_dispatch_secret` : même valeur que `PUSH_DISPATCH_SECRET`.

Aucune clé ni aucun secret n'est versionné. La clé Service Role n'est utilisée que côté serveur.

## Aperçus sociaux

- `komya_public_resource_preview` ne renvoie que le titre et le résumé d'une ressource publiée, non suspendue et non expirée.
- `komya_public_post_preview` n'expose que les interviews publiques et les publications des réseaux publics.
- Les autres publications et les réseaux privés reçoivent des métadonnées génériques.
- Les aperçus de posts utilisent une URL publique de `post-media` tant que le bucket reste public ; après la migration 0029, ils passent à une URL signée de sept jours côté Netlify, uniquement après autorisation de la RPC publique.
- Les médias ouverts dans l'application sont demandés par URLs signées après vérification RLS.
- Les ressources n'ont actuellement aucune image de couverture renseignée ; l'icône KOMYA sert d'image de repli.
- `/sitemap.xml` est alimenté par la RPC publique.

## Migrations Storage 0027–0029

- **0027 — appliquée en production** : retrait des anciennes politiques permissives de `resource-files`, suppression des lectures générales sur les buckets privés vides `offer-media` et `resource-media`, suppression de l'ancien droit d'insertion non conditionné par `komya_active()` sur `post-media`.
- **0028 — prête à appliquer** : complète `komya_can_read_post_media` pour `posts.image_path` et `post_attachments`, et inclut la première image jointe dans l'aperçu public. Elle ne modifie pas la visibilité du bucket.
- **0029 — préparée dans GitHub, non appliquée** : rend `post-media` privé. À appliquer uniquement après le déploiement autorisé du code React et Netlify qui utilisent les URLs signées. Aucun objet n'est supprimé ou déplacé.

L'audit a trouvé 32 objets `post-media` : deux liés à des publications supprimées, 23 liés à des posts du fil public et sept sans post ou pièce jointe active. La migration 0029 empêchera leur accès public direct, tout en conservant l'accès propriétaire et celui des publications visibles.

## Sécurité Supabase observée

- Les 41 tables publiques ont RLS activée.
- Zéro fonction `SECURITY DEFINER` publique n'est dépourvue de `search_path`.
- Le contrôle signale encore cinq fonctions `SECURITY DEFINER` accessibles à anon (deux RPC Push protégées par secret partagé, trois previews/sitemap publics) et 68 accessibles aux membres connectés. Elles doivent être examinées individuellement ; aucune révocation globale n'est faite.
- La protection contre les mots de passe compromis est désactivée ; 38 clés étrangères sont signalées sans index dédié et huit index comme inutilisés. Ces points ne sont pas déclarés corrigés.

## Vérifications et limites

Aucun déploiement Netlify, y compris Deploy Preview ; aucune fusion ; aucun paramètre ou secret Netlify modifié. Le Push reste inactif : les clés VAPID et les secrets Vault ne sont pas configurés, et le nombre d'abonnements enregistrés est zéro. Les tests sur téléphone et les vérifications WhatsApp, Facebook, Messenger, Telegram et LinkedIn nécessitent une version publiée autorisée.
