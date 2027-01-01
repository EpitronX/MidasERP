/**
 * Flash seat release (liste d'attente) — annulation <3h → notif simultanés premiers N liste d'attente
 * Helper PUR — logique classement/première-valide
 */

export type PlaceLiberee = {
  siegeId: string;
  evenementId: string;
  dateEvenement: string;    // AAAA-MM-JJ
  heureEvenement: string;   // HH:MM
  prix: number;
  categorie: string;
};

export type CandidatListeAttente = {
  clientId: string;
  email: string;
  nom: string;
  dateInscription: string;  // ISO timestamp
  preferences: {
    categoriesAcceptees?: string[];  // si vide = toutes
    prixMax?: number;
  };
  statut: 'en_attente' | 'notifie' | 'confirme' | 'expire' | 'refuse';
  holdId?: string;          // si notifié, hold associé
};

export type ConfigFlashSeat = {
  delaiAvantEvenementHeures: number;  // défaut 3h
  nbNotifiesSimultanes: number;       // défaut 5
  dureeHoldMinutes: number;           // défaut 15 min
};

export type ResultatFlashRelease = {
  place: PlaceLiberee;
  notifies: CandidatListeAttente[];   // ceux notifiés (hold créé)
  enAttente: CandidatListeAttente[];  // suivants dans la file
  message: string;
};

const CONFIG_DEFAUT: ConfigFlashSeat = {
  delaiAvantEvenementHeures: 3,
  nbNotifiesSimultanes: 5,
  dureeHoldMinutes: 15,
};

/**
 * Vérifie si on est dans la fenêtre flash (< 3h avant événement)
 */
export function estDansFenetreFlash(
  place: PlaceLiberee,
  config: Partial<ConfigFlashSeat> = {},
  maintenant: Date = new Date()
): boolean {
  const cfg = { ...CONFIG_DEFAUT, ...config };
  const dateEvenement = new Date(`${place.dateEvenement}T${place.heureEvenement}:00Z`);
  const diffHeures = (dateEvenement.getTime() - maintenant.getTime()) / 3600000;

  return diffHeures > 0 && diffHeures <= cfg.delaiAvantEvenementHeures;
}

function estEligiblePourPlace(place: PlaceLiberee, candidat: CandidatListeAttente): boolean {
  // Filtre catégorie
  if (candidat.preferences.categoriesAcceptees && candidat.preferences.categoriesAcceptees.length > 0) {
    if (!candidat.preferences.categoriesAcceptees.includes(place.categorie)) return false;
  }
  // Filtre prix max
  if (candidat.preferences.prixMax !== undefined && place.prix > candidat.preferences.prixMax) return false;
  return true;
}

/**
 * Filtre et trie la liste d'attente selon préférences
 * Priorité : date inscription (FIFO) + préférences match
 */
function filtrerEtTrierCandidats(
  place: PlaceLiberee,
  candidats: CandidatListeAttente[]
): CandidatListeAttente[] {
  return candidats
    .filter(c => c.statut === 'en_attente')
    .filter(c => estEligiblePourPlace(place, c))
    .sort((a, b) => new Date(a.dateInscription).getTime() - new Date(b.dateInscription).getTime());
}

function trouverSuivantCandidat(
  place: PlaceLiberee,
  notifies: CandidatListeAttente[],
  listeAttenteComplete: CandidatListeAttente[],
  candidatActuel: CandidatListeAttente
): CandidatListeAttente | undefined {
  const idsNotifies = new Set(notifies.map(n => n.clientId));

  const nonNotifie = listeAttenteComplete
    .filter(c => c.clientId !== candidatActuel.clientId)
    .filter(c => !idsNotifies.has(c.clientId))
    .filter(c => estEligiblePourPlace(place, c))
    .sort((a, b) => new Date(a.dateInscription).getTime() - new Date(b.dateInscription).getTime())[0];

  if (nonNotifie) return nonNotifie;

  // Fallback: dernier candidat éligible (reverse FIFO) hors candidat répondant
  const eligibles = listeAttenteComplete
    .filter(c => c.clientId !== candidatActuel.clientId)
    .filter(c => estEligiblePourPlace(place, c))
    .sort((a, b) => new Date(b.dateInscription).getTime() - new Date(a.dateInscription).getTime());

  return eligibles[0];
}

/**
 * Lance le flash release : notifie les N premiers candidats éligibles
 * Crée un hold pour chacun (logique pure, pas de persistence)
 */
export function lancerFlashRelease(
  place: PlaceLiberee,
  listeAttente: CandidatListeAttente[],
  config: Partial<ConfigFlashSeat> = {},
  maintenant: Date = new Date()
): ResultatFlashRelease {
  const cfg = { ...CONFIG_DEFAUT, ...config };

  if (!estDansFenetreFlash(place, cfg, maintenant)) {
    return {
      place,
      notifies: [],
      enAttente: listeAttente.filter(c => c.statut === 'en_attente'),
      message: `Hors fenêtre flash (${cfg.delaiAvantEvenementHeures}h avant événement)`,
    };
  }

  const candidatsTries = filtrerEtTrierCandidats(place, listeAttente);
  const aNotifier = candidatsTries.slice(0, cfg.nbNotifiesSimultanes);
  const enAttente = candidatsTries.slice(cfg.nbNotifiesSimultanes);

  // Simule création hold pour chaque notifié
  const notifiesAvecHold = aNotifier.map((c, index) => ({
    ...c,
    statut: 'notifie' as const,
    holdId: `hold_flash_${place.siegeId}_${c.clientId}_${Date.now()}_${index}`,
  }));

  return {
    place,
    notifies: notifiesAvecHold,
    enAttente,
    message: `${notifiesAvecHold.length} candidat(s) notifié(s) sur ${candidatsTries.length} éligible(s) — hold ${cfg.dureeHoldMinutes}min`,
  };
}

/**
 * Traite la réponse d'un candidat notifié (premier valide gagne)
 */
export function traiterReponseFlash(
  holdId: string,
  reponse: 'accepte' | 'refuse' | 'expire',
  notifies: CandidatListeAttente[],
  listeAttenteComplete: CandidatListeAttente[],
  place: PlaceLiberee,
  config: Partial<ConfigFlashSeat> = {}
): { gagnant: CandidatListeAttente | null; nouveauxNotifies: CandidatListeAttente[]; message: string } {
  const _cfg = { ...CONFIG_DEFAUT, ...config };
  void _cfg;
  const candidat = notifies.find(n => n.holdId === holdId);

  if (!candidat) {
    return { gagnant: null, nouveauxNotifies: [], message: 'Hold introuvable' };
  }

  if (reponse === 'accepte') {
    const gagnant = { ...candidat, statut: 'confirme' as const };
    // Les autres notifiés deviennent expirés (place prise)
    const nouveauxNotifies = notifies
      .filter(n => n.holdId !== holdId)
      .map(n => ({ ...n, statut: 'expire' as const }));

    return { gagnant, nouveauxNotifies, message: `${candidat.nom} a accepté — place confirmée` };
  }

  // refuse / expire : seul le candidat répondant change de statut, les autres restent notifiés
  const statutReponse: 'refuse' | 'expire' = reponse === 'refuse' ? 'refuse' : 'expire';
  const candidatMisAJour = { ...candidat, statut: statutReponse };
  const autres = notifies.filter(n => n.holdId !== holdId);
  const idsRestants = new Set(autres.map(n => n.clientId));

  const suivant = trouverSuivantCandidat(place, notifies, listeAttenteComplete, candidat);
  const nouveauxNotifies = [...autres, candidatMisAJour];

  if (suivant && !idsRestants.has(suivant.clientId)) {
    nouveauxNotifies.push({
      ...suivant,
      statut: 'notifie' as const,
      holdId: `hold_flash_${place.siegeId}_${suivant.clientId}_${Date.now()}`,
    });
    return {
      gagnant: null,
      nouveauxNotifies,
      message: reponse === 'refuse'
        ? `${candidat.nom} a refusé — suivant notifié`
        : `Hold expiré pour ${candidat.nom} — suivant notifié`,
    };
  }

  return {
    gagnant: null,
    nouveauxNotifies,
    message: reponse === 'refuse'
      ? `${candidat.nom} a refusé — plus de candidats`
      : `Hold expiré — plus de candidats`,
  };
}

/**
 * Configuration par défaut exportée
 */
export { CONFIG_DEFAUT };
