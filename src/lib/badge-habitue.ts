/**
 * Badge « Habitué / Mécène » — statut relationnel au scan (5e venue, adhérent à jour, mécène)
 * Helper PUR — scoring historique visites/soutiens
 */

export type HistoriqueVisite = {
  date: string;           // AAAA-MM-JJ
  evenementId: string;
  typeBillet: 'gratuit' | 'payant' | 'invitation';
  montantPaye?: number;
};

export type SoutienMecenat = {
  date: string;           // AAAA-MM-JJ
  montant: number;
  type: 'don' | 'adhesion' | 'sponsoring';
  campagneId?: string;
};

export type ProfilRelationnel = {
  clientId: string;
  visites: HistoriqueVisite[];
  soutiens: SoutienMecenat[];
  adhesionActive: boolean;        // adhérent à jour
  dateDerniereAdhesion?: string;  // AAAA-MM-JJ
};

export type BadgeStatut = {
  clientId: string;
  badges: BadgeType[];
  scoreFidelite: number;      // 0-100
  scoreMecenat: number;       // 0-100
  prochaineEtape: string | null; // ex: "1 visite pour 'Habitué'"
};

export type BadgeType = 
  | 'nouveau' 
  | 'habitue' 
  | 'fidele' 
  | 'ambassadeur' 
  | 'adherent' 
  | 'mecene' 
  | 'grand-mecene';

const SEUILS_FIDELITE = {
  habitue: 5,      // 5 visites
  fidele: 15,      // 15 visites
  ambassadeur: 30, // 30 visites
};

const SEUILS_MECENAT = {
  mecene: 100,        // 100€ total dons
  grandMecene: 1000,  // 1000€ total dons
};

/**
 * Calcule le score fidélité (0-100) basé sur nb visites
 */
function calculerScoreFidelite(nbVisites: number): number {
  if (nbVisites >= SEUILS_FIDELITE.ambassadeur) return 100;
  if (nbVisites >= SEUILS_FIDELITE.fidele) return 75;
  if (nbVisites >= SEUILS_FIDELITE.habitue) return 50;
  return Math.min(49, nbVisites * 10); // 1 visite = 10, 4 = 40
}

/**
 * Calcule le score mécénat (0-100) basé sur montant total dons
 */
function calculerScoreMecenat(totalDons: number): number {
  if (totalDons >= SEUILS_MECENAT.grandMecene) return 100;
  if (totalDons >= SEUILS_MECENAT.mecene) return 60;
  return Math.min(59, Math.round((totalDons / SEUILS_MECENAT.mecene) * 60));
}

/**
 * Détermine les badges attribués
 */
function determinerBadges(profil: ProfilRelationnel): BadgeType[] {
  const badges: BadgeType[] = [];
  const nbVisites = profil.visites.length;
  const totalDons = profil.soutiens.filter(s => s.type === 'don').reduce((s, d) => s + d.montant, 0);
  
  // Fidélité
  if (nbVisites >= SEUILS_FIDELITE.ambassadeur) badges.push('ambassadeur');
  else if (nbVisites >= SEUILS_FIDELITE.fidele) badges.push('fidele');
  else if (nbVisites >= SEUILS_FIDELITE.habitue) badges.push('habitue');
  else badges.push('nouveau');
  
  // Adhésion
  if (profil.adhesionActive) badges.push('adherent');
  
  // Mécénat
  if (totalDons >= SEUILS_MECENAT.grandMecene) badges.push('grand-mecene');
  else if (totalDons >= SEUILS_MECENAT.mecene) badges.push('mecene');
  
  return badges;
}

/**
 * Détermine la prochaine étape pour gamification
 */
function determinerProchaineEtape(profil: ProfilRelationnel): string | null {
  const nbVisites = profil.visites.length;
  const totalDons = profil.soutiens.filter(s => s.type === 'don').reduce((s, d) => s + d.montant, 0);
  
  if (nbVisites < SEUILS_FIDELITE.habitue) {
    return `${SEUILS_FIDELITE.habitue - nbVisites} visite(s) pour devenir « Habitué »`;
  }
  if (nbVisites < SEUILS_FIDELITE.fidele) {
    return `${SEUILS_FIDELITE.fidele - nbVisites} visite(s) pour devenir « Fidèle »`;
  }
  if (nbVisites < SEUILS_FIDELITE.ambassadeur) {
    return `${SEUILS_FIDELITE.ambassadeur - nbVisites} visite(s) pour devenir « Ambassadeur »`;
  }
  if (totalDons < SEUILS_MECENAT.mecene) {
    return `${(SEUILS_MECENAT.mecene - totalDons).toLocaleString()} € de dons pour devenir « Mécène »`;
  }
  if (totalDons < SEUILS_MECENAT.grandMecene) {
    return `${(SEUILS_MECENAT.grandMecene - totalDons).toLocaleString()} € de dons pour devenir « Grand Mécène »`;
  }
  return null; // Max atteint
}

/**
 * Calcule le statut relationnel complet (badges + scores)
 */
export function calculerBadgeStatut(profil: ProfilRelationnel): BadgeStatut {
  const nbVisites = profil.visites.length;
  const totalDons = profil.soutiens.filter(s => s.type === 'don').reduce((s, d) => s + d.montant, 0);
  const totalSoutiens = profil.soutiens.reduce((s, d) => s + d.montant, 0);
  
  const scoreFidelite = calculerScoreFidelite(nbVisites);
  const scoreMecenat = calculerScoreMecenat(totalDons);
  const badges = determinerBadges(profil);
  const prochaineEtape = determinerProchaineEtape(profil);
  
  return {
    clientId: profil.clientId,
    badges,
    scoreFidelite,
    scoreMecenat,
    prochaineEtape,
  };
}

/**
 * Version simplifiée pour affichage scan (badge principal + indicateur)
 */
export function getBadgePrincipal(profil: ProfilRelationnel): { badge: BadgeType; label: string; couleur: string } {
  const statut = calculerBadgeStatut(profil);
  
  // Priorité : grand-mécène > mécène > ambassadeur > fidèle > habitué > adhérent > nouveau
  const priorite: BadgeType[] = ['grand-mecene', 'mecene', 'ambassadeur', 'fidele', 'habitue', 'adherent', 'nouveau'];
  const badgePrincipal = priorite.find(b => statut.badges.includes(b)) || 'nouveau';
  
  const labels: Record<BadgeType, { label: string; couleur: string }> = {
    'nouveau': { label: 'Nouveau', couleur: '#9e9e9e' },
    'habitue': { label: 'Habitué', couleur: '#4caf50' },
    'fidele': { label: 'Fidèle', couleur: '#2196f3' },
    'ambassadeur': { label: 'Ambassadeur', couleur: '#9c27b0' },
    'adherent': { label: 'Adhérent', couleur: '#ff9800' },
    'mecene': { label: 'Mécène', couleur: '#ff5722' },
    'grand-mecene': { label: 'Grand Mécène', couleur: '#d32f2f' },
  };
  
  return { badge: badgePrincipal, ...labels[badgePrincipal] };
}

/**
 * Vérifie si client a un badge spécifique
 */
export function aBadge(profil: ProfilRelationnel, badge: BadgeType): boolean {
  return calculerBadgeStatut(profil).badges.includes(badge);
}

/**
 * Seuls exportés pour tests
 */
export { SEUILS_FIDELITE, SEUILS_MECENAT };
