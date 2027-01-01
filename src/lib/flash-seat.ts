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
  const dateEvenement = new Date(`${place.dateEvenement}T${place.heureEvenement}:00`);
  const diffHeures = (dateEvenement.getTime() - maintenant.getTime()) / 3600000;

  return diffHeures > 0 && diffHeures <= cfg.delaiAvantEvenementHeures;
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
    .filter(c => {
      // Filtre catégorie
      if (c.preferences.categoriesAcceptees && c.preferences.categoriesAcceptees.length > 0) {
        if (!c.preferences.categoriesAcceptees.includes(place.categorie)) return false;
      }
      // Filtre prix max
      if (c.preferences.prixMax !== undefined && place.prix > c.preferences.prixMax) return false;
      return true;
    })
    .sort((a, b) => new Date(a.dateInscription).getTime() - new Date(b.dateInscription).getTime());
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
 * Trouve le candidat suivant à notifier.
 * Priorité : premier éligible non encore notifié.
 * Fallback (optionnel) : un éligible de la liste d'origine (hors répondant), en ignorant le statut de notification,
 * pour permettre une re-notification (cas où tous les éligibles ont déjà été notifiés).
 */
function trouverCandidatSuivant(
  place: PlaceLiberee,
  listeAttenteComplete: CandidatListeAttente[],
  clientIdRepondant: string,
  idsNotifies: Set<string>,
  autoriserFallbackDejaNotifie: boolean
): CandidatListeAttente | undefined {
  const eligibles = filtrerEtTrierCandidats(place, listeAttenteComplete)
    .filter(c => c.clientId !== clientIdRepondant);

  const nonNotifie = eligibles.find(c => !idsNotifies.has(c.clientId));
  if (nonNotifie) return nonNotifie;

  if (!autoriserFallbackDejaNotifie) return undefined;

  // Fallback: ré-selectionne un candidat déjà notifié (ignore notify status).
  // On prend le dernier éligible (fin de file) pour éviter de re-boucler sur le même en tête.
  return eligibles[eligibles.length - 1];
}

function creerNotificationFlash(
  place: PlaceLiberee,
  candidat: CandidatListeAttente,
  maintenantMs: number = Date.now()
): CandidatListeAttente {
  return {
    ...candidat,
    statut: 'notifie',
    holdId: `hold_flash_${place.siegeId}_${candidat.clientId}_${maintenantMs}`,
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

  const idsNotifies = new Set(notifies.map(n => n.clientId));
  const suivant = trouverCandidatSuivant(place, listeAttenteComplete, candidat.clientId, idsNotifies);

  if (reponse === 'accepte') {
    const gagnant = { ...candidat, statut: 'confirme' as const };
    // Les autres notifiés deviennent expirés
    const nouveauxNotifies = notifies
      .filter(n => n.holdId !== holdId)
      .map(n => ({ ...n, statut: 'expire' as const }));

    // Notifie le suivant dans la file si places
    if (suivant) {
      return {
        gagnant,
        nouveauxNotifies: [...nouveauxNotifies, creerNotificationFlash(place, suivant)],
        message: `${candidat.nom} a accepté — suivant notifié`,
      };
    }

    return { gagnant, nouveauxNotifies, message: `${candidat.nom} a accepté — place confirmée` };
  }

  if (reponse === 'refuse') {
    const refuse: CandidatListeAttente = { ...candidat, statut: 'refuse' };
    // Les autres notifiés restent notifiés (pas d'expiration globale)
    const autresNotifies = notifies
      .filter(n => n.holdId !== holdId)
      .map(n => ({ ...n, statut: 'notifie' as const }));

    const nouveauxNotifies: CandidatListeAttente[] = [refuse, ...autresNotifies];

    if (suivant) {
      const dejaPresent = nouveauxNotifies.some(n => n.clientId === suivant.clientId);
      const notifiesFinaux = dejaPresent
        ? nouveauxNotifies.map(n => (n.clientId === suivant.clientId ? creerNotificationFlash(place, n) : n))
        : [...nouveauxNotifies, creerNotificationFlash(place, suivant)];
      return {
        gagnant: null,
        nouveauxNotifies: notifiesFinaux,
        message: `${candidat.nom} a refusé — suivant notifié`,
      };
    }

    return { gagnant: null, nouveauxNotifies, message: `${candidat.nom} a refusé — plus de candidats` };
  }

  // expire
  const expire: CandidatListeAttente = { ...candidat, statut: 'expire' };
  // Les autres notifiés restent notifiés (pas d'expiration globale)
  const autresNotifies = notifies
    .filter(n => n.holdId !== holdId)
    .map(n => ({ ...n, statut: 'notifie' as const }));

  const nouveauxNotifies: CandidatListeAttente[] = [expire, ...autresNotifies];

  if (suivant) {
    const dejaPresent = nouveauxNotifies.some(n => n.clientId === suivant.clientId);
    const notifiesFinaux = dejaPresent
      ? nouveauxNotifies.map(n => (n.clientId === suivant.clientId ? creerNotificationFlash(place, n) : n))
      : [...nouveauxNotifies, creerNotificationFlash(place, suivant)];
    return {
      gagnant: null,
      nouveauxNotifies: notifiesFinaux,
      message: `Hold expiré pour ${candidat.nom} — suivant notifié`,
    };
  }

  return { gagnant: null, nouveauxNotifies, message: `Hold expiré — plus de candidats` };
}

/**
 * Configuration par défaut exportée
 */
export { CONFIG_DEFAUT };
