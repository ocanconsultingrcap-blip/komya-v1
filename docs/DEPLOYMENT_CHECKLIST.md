# Checklist de livraison KOMYA — état vérifié au 24 décembre 2026

## État du code

- [x] Code complet préparé sur `feature/komya-background-push-no-deploy`.
- [x] Workflow GitHub sans étape de déploiement : build Vite/TypeScript, tests Node, contrôle Deno de l'Edge Function et syntaxe des scripts.
- [x] Les versions de contrôle précédentes ont passé tous les tests. Un nouveau passage CI est nécessaire après les derniers correctifs de durcissement.
- [ ] Revue finale du parcours fonctionnel dans un navigateur réel.
- [ ] Validation réelle sur téléphone Android et iOS, si ces plateformes sont ciblées.

## GitHub

- Branche de travail : `feature/komya-background-push-no-deploy`.
- Branche applicative de référence : `app`.
- `main` ne doit pas être sélectionnée automatiquement : elle ne contient pas le projet applicatif complet.
- La PR #14 existante est une ancienne PR brouillon de `feature/notifications-deep-links` vers `app`; elle ne contient pas la branche de travail actuelle.
- [ ] Créer une PR de la branche actuelle vers `app` après validation finale si cette étape fait partie de la procédure retenue.
- [ ] Examiner le diff complet et fusionner uniquement après revue.

## Nouveau projet Netlify `komya`

- ID du site : `e4780fa5-5087-461b-a664-f54a2c12d907`.
- [x] Projet Netlify présent.
- [x] Aucun déploiement trouvé dans ce projet.
- [x] Aucune variable d'environnement enregistrée sur ce projet.
- [x] SSO requis pour tous les déploiements/visites selon le paramétrage actuel.
- [ ] Décider de la politique d'accès public avant de lancer KOMYA auprès des MPME.
- [ ] Raccorder le dépôt et choisir explicitement la branche de livraison.
- [ ] Définir les variables Build et Functions selon `docs/PUSH_NOTIFICATIONS_SETUP.md`.
- [ ] Effectuer un premier déploiement uniquement lorsqu'il sera autorisé.

Le SSO actuellement appliqué empêche les visiteurs extérieurs à l'équipe ainsi que les robots de prévisualisation sociale d'atteindre le site. Aucun réglage d'accès n'a été modifié.

## Supabase

- [x] Projet Supabase : `vdymplwbjlmulakcjqyh`.
- [x] Historique distant vérifié jusqu'à la migration 0028.
- [x] Politiques Storage de contrôle des médias présentes.
- [x] Trigger de notification Push et RPC de distribution présents.
- [ ] Migration 0029 : partage public facultatif des publications ordinaires.
- [ ] Migration 0030 : rendre le bucket `post-media` privé, uniquement après préparation et publication du client qui utilise les URL signées.
- [x] Bucket `post-media` encore public à la dernière vérification.
- [x] Colonne `posts.share_public` absente à la dernière vérification.
- [ ] Ne pas appliquer 0030 avant la configuration de la clé serveur dans Netlify Functions et la validation des aperçus signés.

Aucune migration n'a été appliquée pendant cette phase.

## Notifications en arrière-plan

- [x] Table `push_subscriptions`, RLS et trigger présents.
- [x] RPC `komya_get_push_delivery` et `komya_delete_expired_push_subscription` présentes et protégées par un secret Vault.
- [x] Code de l'Edge Function `push-dispatch` présent dans GitHub.
- [ ] Déployer l'Edge Function avec `verify_jwt=false` après autorisation.
- [ ] Configurer `PUSH_DISPATCH_SECRET`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` et `VAPID_SUBJECT`.
- [ ] Ajouter `komya_push_dispatch_url` et `komya_push_dispatch_secret` dans Vault.
- [ ] Configurer `VITE_VAPID_PUBLIC_KEY` pour le build du client.
- [x] Aucun abonnement d'appareil enregistré à la dernière vérification.
- [ ] Tester la réception en arrière-plan et le clic vers les destinations.
- [ ] Vérifier le nettoyage des abonnements expirés.

À la dernière vérification, les deux secrets Vault de dispatch étaient absents, aucune clé VAPID n'était configurée et l'Edge Function n'était pas déployée. Les notifications arrière-plan ne sont donc pas encore actives en production.

## Sécurité

- [x] Aucune alerte critique dans le rapport Supabase consulté.
- [x] Cinq fonctions SECURITY DEFINER accessibles à anon identifiées et examinées : deux RPC de Push protégées par Vault et trois fonctions de contenu public.
- [x] Les droits CREATE sur le schéma `public` sont refusés à anon et authenticated.
- [ ] Poursuivre la revue individuelle des 68 fonctions SECURITY DEFINER accessibles à authenticated avant ouverture publique.
- [ ] Activer la protection contre les mots de passe compromis dans les paramètres Auth, après décision et contrôle.
- [ ] Tester les politiques RLS avec plusieurs comptes, y compris un compte suspendu et un membre extérieur à un réseau privé.
- [ ] Faire une revue de sécurité finale indépendante avant lancement à grande échelle.

Les alertes SECURITY DEFINER ne doivent pas être traitées par une révocation générale : plusieurs fonctions sont nécessaires aux opérations applicatives ou aux politiques RLS.

## Validation avant lancement public

- [ ] Build de production sur le commit final.
- [ ] Tests utilisateurs : inscription, connexion, profil, publication, réseau, messages, notifications, ressources et administration.
- [ ] Tester l'accès aux publications privées et l'opt-in public.
- [ ] Tester le partage et les métadonnées Open Graph/Twitter sur WhatsApp, Facebook, LinkedIn, Telegram et Messenger.
- [ ] Tester le sitemap public.
- [ ] Tester les images après activation du bucket privé.
- [ ] Tester les notifications Push lorsque l'application est fermée.
- [ ] Vérifier URL de redirection, politique d'accès, confidentialité et sauvegardes.

## Limites de la phase actuelle

Cette branche est préparée pour revue et validation. Les services distants ne sont pas encore activés : pas de déploiement Netlify ou Supabase, pas de migration appliquée, pas de secret ni de variable ajouté, pas de modification SSO, pas de fusion GitHub.
