# Notifications en arrière-plan et partage KOMYA

## État et architecture

KOMYA utilise Web Push avec son Service Worker PWA. Lorsqu'une ligne est créée dans `public.notifications`, un trigger Supabase peut appeler la fonction Netlify `push-dispatch` de manière asynchrone. Le clic sur une notification ouvre la destination précise : publication, commentaire, ressource, conversation, réseau ou profil.

Les notifications Push restent **préparées mais non activées en production** tant que les variables VAPID et les deux secrets Vault ne sont pas configurés et que la fonction Netlify n'a pas été publiée dans un déploiement autorisé.

## Fonctionnement Push

- Un abonnement propre à chaque appareil/navigateur est créé après consentement explicite.
- L'endpoint et les clés de chiffrement sont conservés dans `push_subscriptions`, protégée par RLS.
- Le serveur utilise VAPID et le chiffrement Web Push AES-128-GCM.
- Les abonnements expirés (réponse 404/410) sont supprimés par une RPC contrôlée.
- La fonction Netlify n'utilise pas la clé Service Role : elle appelle les RPC serveur avec la clé anon et un secret partagé stocké dans Supabase Vault.
- Les abonnements sont liés au compte KOMYA actuellement connecté.
- Le Service Worker n'intercepte pas les données Supabase ou les réponses API privées ; seuls les assets statiques sont mis en cache.
- Le clic sur une notification navigue aussi le client existant vers la bonne URL si l'application React n'a pas encore monté son écouteur.

## Générer les clés

Sur une machine avec Node.js :

```sh
node scripts/generate-vapid-keys.mjs
```

Ne jamais ajouter la clé privée VAPID ou le secret Push au dépôt.

## Variables nécessaires pour une activation future

À configurer dans Netlify uniquement après autorisation explicite de déployer :

**Scope Functions**
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VAPID_PUBLIC_KEY`
- `VAPID_PRIVATE_KEY` (secret)
- `VAPID_SUBJECT`
- `PUSH_DISPATCH_SECRET` (secret)

**Scope Builds**
- `VITE_VAPID_PUBLIC_KEY` (clé publique uniquement)

La clé publique doit être identique dans `VAPID_PUBLIC_KEY` et `VITE_VAPID_PUBLIC_KEY`.

Après publication autorisée de la fonction, ajouter dans Supabase Vault :
- `komya_push_dispatch_url` = URL de la fonction `/.netlify/functions/push-dispatch`
- `komya_push_dispatch_secret` = même valeur que `PUSH_DISPATCH_SECRET` dans Netlify.

Aucun secret Vault d'envoi ne doit être créé avant que l'URL de la fonction soit disponible.

## Migrations Supabase

Les migrations du dépôt `0014` à `0026` couvrent :
- table des abonnements Push et politiques RLS ;
- aperçus publics de ressources et publications ;
- catégories et filtres de publications ;
- deep links de notifications de commentaires ;
- sitemap public ;
- RPC de distribution Push protégées par secret ;
- garde-fous de visibilité des contenus ;
- privilèges des fonctions et sécurisation du `search_path` ;
- optimisation des politiques RLS ;
- contrôle d'appartenance aux conversations pour les reçus de lecture ;
- restriction des statistiques détaillées aux propriétaires de ressources et à la modération ;
- consolidation des politiques RLS permissives et suppression des anciens contournements d'insertion.

Les migrations `0014` à `0026` ont été enregistrées dans le projet Supabase KOMYA. La migration `0024` retire les droits anon inutiles sur `komya_delete_network`, `komya_toggle_pin` et `komya_increment_post_view`, tout en maintenant leur accès authentifié. Elle fixe aussi leur `search_path` vide.

La migration `0024` optimise les 67 politiques RLS qui réévaluaient `auth.uid()` à chaque ligne, en le remplaçant par une sous-requête stable `(select auth.uid())`, sans changer les conditions d'accès.

La migration `0025` impose l'appartenance à une conversation avant de marquer les messages comme lus, limite les statistiques de ressources à leur propriétaire ou à la modération, et ne compte les vues que pour les publications visibles.

La migration `0026` a supprimé les politiques RLS qui se chevauchaient. Elle ferme notamment une ancienne politique d'insertion des commentaires qui contournait les contrôles d'activité/visibilité, empêche un destinataire de supprimer le blocage posé par un autre membre, et rétablit le contrôle `komya_active()` pour la création de réseaux et d'offres. Les droits staff et propriétaires sont conservés par des politiques distinctes par action.

## Aperçus sociaux et SEO

- `komya_public_resource_preview` ne renvoie que titre et résumé d'une ressource publiée, non suspendue et non expirée.
- `komya_public_post_preview` limite les données aux interviews publiées hors réseau et aux publications des réseaux publics.
- Les réseaux privés et les publications ordinaires non publiques ne sont pas exposés.
- `komya_public_sitemap` alimente `/sitemap.xml` ; la réécriture Netlify, `force = true` évite que le vieux fichier statique ne masque le sitemap dynamique.
- Les routes `/post/:id`, `/network-post/:id` et `/resource/:id` sont réécrites vers le rendu serveur des aperçus Open Graph et Twitter.
- Les liens profonds de groupes/réseaux, profils et conversations sont interprétés côté application.

## Contrôles Supabase observés après la migration 0026

- 41 tables publiques sur 41 ont RLS activée.
- `push_subscriptions` possède 4 politiques RLS et n'est pas lisible ni inscriptible par `anon`.
- Les trois fonctions `komya_delete_network`, `komya_toggle_pin` et `komya_increment_post_view` ne sont plus exécutables par `anon` ; elles restent exécutables par `authenticated`.
- La fonction trigger Push n'est exécutable ni par `anon` ni par `authenticated`.
- Les deux RPC Push sont exécutables par `anon` uniquement pour permettre l'appel Netlify, mais exigent le secret partagé stocké dans Vault.
- Les 67 politiques RLS optimisées ont été réécrites ; le contrôle de performance ne signale plus `auth_rls_initplan`.
- Le test d'un utilisateur non membre d'une conversation est refusé ; un membre conserve le droit de marquer ses messages reçus comme lus.
- Le test d'un non-propriétaire ne renvoie aucune statistique privée ; le propriétaire conserve l'accès à ses propres statistiques.
- Le test de comptage des vues est limité aux publications visibles.
- Les 20 alertes `multiple_permissive_policies` ont disparu après consolidation.
- La simulation d'un compte suspendu confirme qu'il n'est plus considéré actif et ne peut plus satisfaire les conditions d'insertion des réseaux, offres ou commentaires.

## Alertes restantes, à traiter sans révocation globale

Le dernier contrôle Supabase continue de signaler :
- 5 fonctions `SECURITY DEFINER` accessibles à `anon` : deux RPC Push qui vérifient le secret partagé et trois RPC d'aperçu/sitemap explicitement publiques. Elles sont attendues dans cette architecture et doivent rester limitées à leurs seules données nécessaires.
- 68 fonctions `SECURITY DEFINER` accessibles à `authenticated`. Plusieurs sont des fonctions métier ou des helpers RLS utilisés par l'application. Il faut poursuivre la revue individuelle de leurs corps, contrôles d'identité et autorisations avant de retirer des droits.
- La protection des mots de passe compromis Supabase Auth est désactivée. Elle doit être activée dans les paramètres Auth du projet ; aucun outil de configuration Auth n'est disponible dans cette session.
- Les alertes `multiple_permissive_policies` sont maintenant à zéro. Il reste 38 clés étrangères signalées sans index dédié et 8 index signalés comme inutilisés ; ils demandent une analyse d'usage et de charge avant toute modification.

Ces alertes ne sont pas déclarées corrigées. La sécurité n'est pas présentée comme « sans avertissement ».

## Vérifications et limites de publication

- Aucun déploiement Netlify n'a été lancé par cette étape.
- Aucune modification des paramètres du site Netlify n'a été effectuée.
- Aucune fusion de branche ou de PR n'a été effectuée.
- La PR #14 reste en brouillon/ouvert et vise une autre branche.
- Le Deploy Preview déjà présent concerne la PR #14, pas la branche de travail actuelle.
- Les secrets VAPID et Vault ne sont pas activés.
- Les notifications Push ne sont pas encore testées sur appareils réels.
- Le build complet doit être exécuté par le workflow CI de vérification de la branche ; ce workflow ne comporte aucune étape de déploiement.


## Médias de publication privés (migration 0028 préparée)

Le bucket `post-media` est actuellement public, ce qui permettrait de télécharger par URL directe même les objets dont les politiques Storage devraient limiter l'accès. Le contrôle de production a trouvé 32 objets : 2 attachés à des publications supprimées, 23 à des publications du fil public et 7 sans publication/pièce jointe correspondante.

La migration `0028_private_post_media_and_signed_previews.sql` prépare le passage du bucket en privé et étend `komya_can_read_post_media` aux anciens `posts.image_path` et aux pièces jointes `post_attachments`. Le composant React signe désormais chaque image/fichier après vérification RLS. La fonction Netlify signe uniquement l'image d'une publication déjà autorisée par `komya_public_post_preview`.

**Ordre obligatoire de mise en production :** déployer d'abord le code qui utilise les URLs signées, puis appliquer la migration 0028. Ne pas appliquer 0028 avant le nouveau code, car l'ancienne version de l'application utilise encore des URLs publiques.

La fonction Netlify utilise `SUPABASE_SERVICE_ROLE_KEY` uniquement côté serveur pour créer une URL signée d'image de publication publique, valable 7 jours. Cette clé ne doit jamais être exposée via une variable `VITE_*`. Sans elle, le texte et le titre de l'aperçu fonctionnent, avec l'icône KOMYA comme image de repli.
