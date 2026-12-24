# Notifications en arrière-plan et partage KOMYA

## Notifications Push

KOMYA utilise Web Push avec son Service Worker PWA. Une insertion dans `public.notifications` déclenche un envoi asynchrone via le trigger Supabase et la fonction Netlify `push-dispatch`. Le clic ouvre directement la destination : publication, commentaire, ressource, conversation, réseau ou profil.

Le code, le schéma d'abonnement, les RPC protégées par secret partagé, le trigger et le Service Worker sont présents. La compilation et les tests automatisés de la branche de consolidation passent.

Les notifications Push ne sont pas encore actives en production : aucun abonnement n'est enregistré, les variables VAPID et le secret de dispatch sont absents de Netlify, et les deux secrets Vault ne sont pas configurés. Chaque appareil nécessite un consentement explicite ; les abonnements sont liés au compte et protégés par RLS.

## Configuration différée après autorisation de publication

Générer les clés avec `node scripts/generate-vapid-keys.mjs`. Ne jamais versionner les clés privées ni les secrets.

Netlify — scope **Functions** :
- `VAPID_PUBLIC_KEY`
- `VAPID_PRIVATE_KEY` (secret)
- `VAPID_SUBJECT`
- `PUSH_DISPATCH_SECRET` (secret)
- `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` sont déjà configurées et accessibles aux Functions.

Netlify — scope **Builds** :
- `VITE_VAPID_PUBLIC_KEY` (clé publique uniquement)

Supabase Vault :
- `komya_push_dispatch_url` : URL `https://komya-1.netlify.app/.netlify/functions/push-dispatch`
- `komya_push_dispatch_secret` : même valeur que `PUSH_DISPATCH_SECRET`.

Les variables Netlify doivent être ajoutées puis prises en compte par une publication autorisée. Lors de l'audit, l'API Netlify a refusé la modification des variables avec une réponse 403 ; seules les deux variables publiques Supabase sont actuellement présentes. Aucun secret Vault n'est actuellement enregistré.

## Aperçus sociaux

- `komya_public_resource_preview` ne renvoie que le titre et le résumé d'une ressource publiée, non suspendue et non expirée.
- `komya_public_post_preview` expose les interviews, les publications des réseaux publics et les publications ordinaires dont l'auteur a explicitement activé l'aperçu public au moment du partage. L'auteur peut ensuite désactiver cet aperçu.
- Les publications ordinaires privées et les réseaux privés reçoivent des métadonnées génériques.
- Les aperçus de publications utilisent l'URL publique de `post-media` tant que le bucket reste public. Après migration 0029, la fonction Netlify utilise une URL signée côté serveur.
- Les médias affichés dans l'application sont lus via des URLs signées après vérification des droits.
- Les ressources n'ont actuellement pas d'image de couverture ; l'icône KOMYA sert d'image de repli.
- `/sitemap.xml` est alimenté par la RPC publique.

## Migration de partage public des publications

- **0030 — préparée dans GitHub, non appliquée en production** : ajoute le choix de rendre une publication ordinaire partageable publiquement, une RPC limitée à son auteur et l'ajout de ces publications au sitemap. Les interviews restent publiques et les réseaux privés ne sont jamais rendus publics par cette option.

## Migrations Storage 0027–0029

- **0027 — appliquée en production** : retrait des anciennes politiques permissives de `resource-files`, suppression des lectures générales sur les buckets privés vides `offer-media` et `resource-media`, suppression de l'ancien droit d'insertion non conditionné par `komya_active()` sur `post-media`.
- **0028 — appliquée en production** : complète `komya_can_read_post_media` pour `posts.image_path` et `post_attachments`, et inclut la première image jointe dans l'aperçu public. Elle ne modifie pas la visibilité du bucket.
- **0029 — présente dans GitHub, non appliquée en production** : rend `post-media` privé. La base confirme actuellement `storage.buckets.public = true` pour ce bucket. À appliquer uniquement après publication autorisée du client et des fonctions Netlify utilisant les URLs signées. Aucun objet n'est supprimé ou déplacé.

L'audit antérieur a trouvé 32 objets `post-media` : deux liés à des publications supprimées, 23 liés à des posts du fil public et sept sans post ou pièce jointe active.

## Sécurité Supabase observée

- Les tables publiques ont RLS activée.
- Les fonctions Push internes exigent un secret partagé lu dans Vault et leurs privilèges ont été restreints à la suite des migrations de durcissement. Les deux entrées Vault sont actuellement absentes : la protection est prête dans le code SQL, mais l'envoi Push reste inactif jusqu'à leur configuration.
- Les trois RPC publiques d'aperçu/sitemap sont des fonctions `SECURITY DEFINER` volontairement exposées en lecture, avec `search_path` vide et une sélection de contenus explicitement publics.
- Le contrôle Supabase signale encore cinq fonctions `SECURITY DEFINER` accessibles à anon (les deux RPC Push protégées par secret partagé et les trois RPC publiques d'aperçu/sitemap) et 68 accessibles aux membres connectés. Elles doivent être examinées individuellement ; aucune révocation globale n'est faite.
- La protection contre les mots de passe compromis est désactivée ; 38 clés étrangères sont signalées sans index dédié et huit index comme inutilisés. Ces points ne sont pas déclarés corrigés.

## Règles

Aucun déploiement Netlify, Deploy Preview inclus, aucune fusion et aucune migration supplémentaire sans autorisation explicite. Les tests sur téléphone et les vérifications WhatsApp, Facebook, Messenger, Telegram et LinkedIn nécessitent une version publiée autorisée.
