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
export const CONTROL: Record<number, string> = {
  0: 'Non vérifié',
  1: 'Informations fournies',
  2: 'Documents vérifiés',
  3: 'Contrôle renforcé'
};

export const DELIVERY: Record<string, string> = {
  'En ligne': 'En ligne',
  'Présentiel': 'Présentiel',
  'Mixte': 'Mixte'
};

export const KINDS: Record<string, string> = {
  'Formation': 'Formation',
  'Outil': 'Outil',
  'Service': 'Service',
  'Modèle': 'Modèle'
};
export const RES_CATS = ['Business', 'Marketing', 'Finance', 'Juridique', 'Tech'];

export const BADGES: Record<string, string> = {
  debutant: 'Débutant',
  apprenti: 'Apprenti',
  confirme: 'Confirmé',
  expert: 'Expert',
  maitre: 'Maître'
};

export function stars(avg: number | null | undefined): string {
  if (avg === null || avg === undefined || isNaN(avg)) {
    return '☆☆☆☆☆';
  }
  const full = Math.floor(avg);
  const half = avg % 1 >= 0.5 ? 1 : 0;
  return '★'.repeat(full) + (half ? '½' : '') + '☆'.repeat(5 - full - half);
}
