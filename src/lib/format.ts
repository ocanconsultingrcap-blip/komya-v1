export const POST_CATS = [
  'Questions et entraide',
  'Expériences entrepreneuriales',
  'Réussites et difficultés',
  'Opportunités et partenariats',
  'Conseils et pratiques',
  'Présentation d\'activité',
  'Interview'
];

export const INTRO_CTXS = [
  'On est dans le même secteur',
  'Je veux ton avis sur mon prix',
  'Je cherche un partenaire',
  'J\'ai une question sur ton activité'
];

export const GROUP_CATS = ['Général', 'Projets', 'Questions', 'Annonces'];
export const CONTROL = ['Aucun contrôle', 'Profil examiné', 'Références vérifiées', 'Prestataire vérifié par KOMYA'];
export const DELIVERY: Record<string, string> = { download: 'Fichier à télécharger', link: 'Lien d’accès', text: 'Contenu à lire dans KOMYA', session: 'Séances avec le prestataire', manual: 'Livraison convenue avec le prestataire' };
export const KINDS: Record<string, string> = { formation: 'Formation', coaching: 'Coaching', conseil: 'Conseil', outil: 'Outil numérique', fichier: 'Fichier ou modèle', guide: 'Guide pratique', service: 'Service professionnel', autre: 'Autre' };
export const RES_CATS = ['Business', 'Marketing', 'Finance', 'Juridique', 'Tech'];

export const BADGES: Record<string, string> = { team: 'Équipe KOMYA', builder: 'Bâtisseur', actor: 'Acteur', inspiring: 'Inspirant', contributor: 'Contributeur', cash: 'Caisse tenue', useful: 'Partage utile', present: 'Répond présent', price: 'Prix clair' };

export function stars(avg: number | null | undefined): string {
  if (avg === null || avg === undefined || isNaN(avg)) {
    return '☆☆☆☆☆';
  }
  const full = Math.floor(avg);
  const half = avg % 1 >= 0.5 ? 1 : 0;
  return '★'.repeat(full) + (half ? '½' : '') + '☆'.repeat(5 - full - half);
}
