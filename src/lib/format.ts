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
export const CONTROL = ['Public', 'Privé'];
export const DELIVERY = ['En ligne', 'Présentiel', 'Mixte'];
export const KINDS = ['Formation', 'Outil', 'Service', 'Modèle'];
export const RES_CATS = ['Business', 'Marketing', 'Finance', 'Juridique', 'Tech'];

export const BADGES = [
  { min: 0, label: 'Débutant' },
  { min: 50, label: 'Apprenti' },
  { min: 100, label: 'Confirmé' },
  { min: 200, label: 'Expert' },
  { min: 500, label: 'Maître' },
];

export function stars(avg: number | null | undefined): string {
  if (avg === null || avg === undefined || isNaN(avg)) {
    return '☆☆☆☆☆';
  }
  const full = Math.floor(avg);
  const half = avg % 1 >= 0.5 ? 1 : 0;
  return '★'.repeat(full) + (half ? '½' : '') + '☆'.repeat(5 - full - half);
}

// Returns the display label stored under `key` in a lookup table, or the key itself when there is none.
export function labelFor(table: readonly string[] | Readonly<Record<string, string>>, key: string): string {
  return (table as Readonly<Record<string, string | undefined>>)[key] ?? key;
}
