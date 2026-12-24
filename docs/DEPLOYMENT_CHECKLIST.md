# État de préparation et checklist de publication KOMYA

## État vérifié

- [x] Application React/TypeScript/Vite et Supabase opérationnelle.
- [x] Netlify signale désormais `https://komya-1.netlify.app/` comme URL primaire du site (le nom du site est `komya-1`). L'ancienne URL `komya.netlify.app` n'est plus signalée comme URL primaire ; vérifier son éventuel statut d'alias avant toute communication publique.
- [x] Production toujours publiée depuis la branche `app`, commit `eab4e25989add76b6d7b5d82f2d0f0ce6015f912`.
- [x] Branche de consolidation : `feature/komya-background-push-no-deploy`.
- [x] Vérification GitHub Actions de la branche de consolidation réussie : installation, `npm run build`, tests Web Push/métadonnées et contrôles syntaxiques.
- [x] PR #14 toujours ouverte en brouillon, non fusionnée.
- [x] Migration Storage 0027 appliquée en production.
- [x] Migration Storage 0028 appliquée en production : contrôle d'accès aux médias de publication et image jointe pour l'aperçu social.
- [x] Migration 0029 présente dans GitHub mais non appliquée : le bucket `post-media` est encore public, ce qui est confirmé par la base.
- [x] Table `push_subscriptions`, politiques RLS, RPC de livraison et trigger après insertion d'une notification présents en production.
- [x] Extensions Supabase Vault et pg_net présentes.
- [x] Aucun abonnement Push enregistré pour le moment.

## Données publiques disponibles pour les tests

- La RPC d'aperçu des ressources a été testée directement sur Supabase : elle renvoie le titre et le résumé attendus.
- Le sitemap public renvoie actuellement 7 URL.
- La base ne contient actuellement aucune publication de catégorie `Interview` et aucun réseau public ; les aperçus réels de publications/réseaux ne peuvent donc pas être validés avec un contenu de production existant. Les tests automatisés couvrent les métadonnées d'interview et la protection des publications non publiques.
- Il existe actuellement une ressource publiée utilisable pour tester le partage.

## État des Deploy Previews

Les erreurs Netlify avec code 2 concernent des commits antérieurs de `feature/notifications-deep-links`. Une tentative plus récente, sur le commit `0c06487e80bcd7fddb4d289ab4ba171d86d6d85d`, a produit un Deploy Preview en état `ready`. Les logs détaillés des builds échoués ne sont pas accessibles via les informations Netlify disponibles ; leur cause exacte n'est donc pas affirmée.

La branche de consolidation actuelle n'a pas été déployée sur Netlify. Sa compilation et ses tests ont été exécutés par GitHub Actions.

## Blocages avant activation Push

- [ ] Configurer dans Netlify les variables VAPID (clé publique pour le build, clés publique/privée et sujet pour Functions) et le secret de dispatch.
- [ ] Enregistrer dans Supabase Vault l'URL de la fonction `push-dispatch` et le même secret partagé.
- [ ] Publier explicitement le code Netlify et le client qui enregistrent les abonnements.
- [ ] Activer les notifications sur un appareil Android et tester la réception application fermée.
- [ ] Tester chaque destination depuis une notification : publication, commentaire, ressource, conversation, réseau et profil.

Au moment du dernier audit, Netlify ne contient que les variables Supabase publiques `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`. Les variables Push et les deux secrets Vault sont absents. La tentative de modification des variables Netlify a été refusée par l'API (403) ; aucun changement n'a été appliqué.

## Blocages avant publication des médias privés

- [ ] Vérifier le client et les aperçus sociaux avec les URLs signées.
- [ ] Configurer `SUPABASE_SECRET_KEY` (ou l'ancienne `SUPABASE_SERVICE_ROLE_KEY`) dans le scope Functions de Netlify pour signer les images d'aperçu.
- [ ] Après validation et publication autorisée du code, appliquer la migration 0029 pour rendre `post-media` privé.
- [ ] Tester lecture, ajout, suppression et aperçus des images avec plusieurs comptes.

Ne pas appliquer 0029 tant que la version publiée ne sait pas lire les médias via des URLs signées.

## Validation fonctionnelle externe

- [ ] Vérifier les aperçus réels WhatsApp, Facebook, Messenger, Telegram et LinkedIn, notamment pour une publication ordinaire explicitement rendue partageable par son auteur (migration 0030).
- [ ] Vérifier le sitemap et les balises Open Graph/Twitter avec les URL de production.
- [ ] Effectuer les tests de parcours sur téléphone : inscription, connexion, fil, publication, réseaux, ressources, messages, notifications et administration.
- [ ] Tester les règles RLS avec plusieurs comptes, dont un utilisateur extérieur à un réseau privé.
- [ ] Vérifier les paramètres Auth, URL de redirection, sauvegardes, confidentialité et conditions d'utilisation.

## Règles de publication

- Aucun merge de PR #14 ou de branche de consolidation sans autorisation.
- Aucun déploiement Netlify, Deploy Preview inclus, sans autorisation explicite.
- Aucune migration de production supplémentaire sans contrôle préalable et autorisation.
