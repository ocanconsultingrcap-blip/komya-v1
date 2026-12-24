# Revue de sécurité KOMYA — état au 24 décembre 2026

## Périmètre et méthode

Cette revue porte sur les contrôles Supabase du projet `vdymplwbjlmulakcjqyh`, les fonctions PostgreSQL `SECURITY DEFINER` exposées via le schéma `public`, la configuration de stockage et le chemin de notification Push. Elle combine les résultats Supabase Security Advisor et des inspections ciblées des définitions SQL et des droits d'exécution.

Il s'agit d'une revue technique de préparation, pas d'un test d'intrusion externe ni d'une certification de sécurité. Les 68 fonctions appelables par `authenticated` ont été inventoriées et classées par contrôles visibles, mais toutes n'ont pas fait l'objet d'une revue manuelle exhaustive de chaque chemin de code.

## Résumé des contrôles Supabase

- Aucune alerte critique n'a été retournée par le contrôle de sécurité consulté.
- 89 fonctions `SECURITY DEFINER` existent dans le schéma `public` : les 89 ont une valeur `search_path` explicite (aucune n'est sans réglage).
- 68 fonctions sont exécutables par `authenticated`; cinq sont exécutables par `anon`.
- Toutes les tables du schéma `public` ont RLS activé.
- La protection Auth contre les mots de passe compromis est désactivée.
- Les droits CREATE sur le schéma `public` sont refusés à `anon` et `authenticated`; l'accès USAGE reste accordé.
- Les alertes de performance et de santé ne sont pas un substitut à cet audit des autorisations.

Un avertissement de l'Advisor indique une surface d'exposition à examiner, mais ne prouve pas à lui seul une vulnérabilité. Une révocation globale casserait des opérations normales et potentiellement des politiques RLS.

## Les cinq fonctions accessibles à anon

| Fonction | Justification et contrôle observé |
|---|---|
| `komya_get_push_delivery(uuid,text)` | RPC technique du dispatcher. Compare le secret reçu au secret Vault `komya_push_dispatch_secret` avant de lire une notification et les abonnements de son destinataire. |
| `komya_delete_expired_push_subscription(uuid,text)` | RPC technique de nettoyage. Exige le même secret Vault avant de supprimer l'abonnement indiqué. |
| `komya_public_post_preview(uuid,boolean)` | Endpoint d'aperçu public limité aux interviews publiques, aux publications de réseaux publics et, après migration 0029, aux publications ordinaires explicitement partagées. |
| `komya_public_resource_preview(uuid)` | Ne renvoie que titre et résumé pour une ressource publiée, non suspendue et non expirée. |
| `komya_public_sitemap()` | Énumère les chemins des ressources publiées et des contenus publics admissibles. |

Les deux fonctions Push échouent de façon fermée si le secret Vault est absent ou incorrect. À la dernière vérification, ce secret n'était pas encore installé dans Vault : les appels de dispatch ne peuvent donc pas être activés.

## Fonctions accessibles aux utilisateurs authentifiés

L'inspection ciblée a confirmé plusieurs familles de contrôles :

- Opérations d'administration et de modération : vérification via `komya_is_admin()` ou `komya_is_staff()`.
- Opérations sur les publications : contrôle de l'auteur avec `auth.uid()`.
- Réseaux et conversations : contrôles d'appartenance et de rôle.
- Ressources : contrôle du propriétaire ou du rôle de modération pour les statistiques, le contenu et les fichiers.
- Paiement : confirmation réservée au rôle `service_role` ou à l'administration; la création de commande est actuellement désactivée par une exception explicite.
- Statistiques de profil, classement et synthèse prestataire : données agrégées utilisées pour les pages publiques.

Les fonctions auxiliaires `komya_active()`, `komya_is_staff()`, `komya_is_admin()`, `komya_is_conversation_member()`, `komya_network_visible()` et d'autres contrôles sont appelés depuis des fonctions métiers et des politiques RLS. Elles ne doivent pas être supprimées ou révoquées en bloc.

## Points de vigilance identifiés

1. **Protection contre les mots de passe compromis** : désactivée dans Auth. À traiter dans les paramètres Auth avant l'ouverture publique, après vérification des contraintes d'inscription et de la politique de mot de passe.
2. **Partage public** : la migration 0029 n'est pas appliquée. Le champ `posts.share_public` est absent de la base vérifiée. La migration préparée a été durcie pour empêcher un compte suspendu d'activer un partage, tout en lui permettant de désactiver un partage existant.
3. **Médias de publication** : le bucket `post-media` est encore public. La migration 0030 doit le rendre privé uniquement après déploiement du client compatible et configuration du secret serveur dans les fonctions Netlify qui signent les images.
4. **Compteur de vues** : `komya_increment_post_view` incrémente le compteur des publications visibles sans mécanisme de limitation identifié dans la fonction. Une automatisation abusive peut gonfler les statistiques; une limitation (par utilisateur/session et période) est une amélioration à prévoir.
5. **Liens de publication** : `komya_add_post_link` vérifie que la publication appartient à l'utilisateur connecté et n'est pas supprimée. Aucun contrôle `komya_active()` n'a été trouvé dans cette fonction. Il serait utile de bloquer l'ajout de liens par des comptes suspendus si c'est la règle produit attendue.

Les points 4 et 5 sont des observations de durcissement, pas la preuve d'un accès non autorisé aux données privées.

## Stockage

Les politiques Storage inspectées restreignent les opérations aux propriétaires ou aux rôles de modération, et la lecture des médias de publication passe par `komya_can_read_post_media(name)`. Tant que le bucket `post-media` reste public, la lecture publique des objets contourne toutefois les politiques de lecture Storage : la migration 0030 est le verrou qui rendra ces politiques effectivement applicables aux lectures anonymes.

## Push et secrets

À la dernière vérification :
- `push_subscriptions` contient zéro appareil.
- Le trigger `komya_notification_push` est présent.
- Les fonctions Edge déployées ne comprennent pas `push-dispatch`.
- Les secrets Vault `komya_push_dispatch_url` et `komya_push_dispatch_secret` sont absents.
- Aucune clé VAPID n'est configurée.

Le code Push est préparé dans GitHub et couvert par des tests de chiffrement. Il ne faut pas qualifier les notifications en arrière-plan d'actives tant que l'Edge Function, les secrets et les abonnements réels n'ont pas été configurés et testés.

## État des changements

Cette revue n'a modifié ni les permissions SQL de production, ni les paramètres Auth, ni les politiques Storage distantes. Les corrections en préparation restent sur la branche GitHub. Aucune migration n'a été appliquée et aucun déploiement n'a été lancé.
