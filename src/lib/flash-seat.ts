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

/**
 * Filtre et trie la liste d'attente selon préférences
 * Priorité : date inscription (FIFO) + préférences match
 */
function filtrerEtTrierCandidats(
  place: PlaceLiberee,
  candidats: CandidatListeAttente[]
): CandidatListeAttente[] {
  return candidats
    .filter((c) => c.statut === 'en_attente')
    .filter((c) => {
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
      enAttente: listeAttente.filter((c) => c.statut === 'en_attente'),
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

  const candidat = notifies.find((n) => n.holdId === holdId);
  if (!candidat) {
    return { gagnant: null, nouveauxNotifies: [], message: 'Hold introuvable' };
  }

  // Le suivant doit être éligible pour la place, pas déjà notifié (hold actif) et pas le répondant.
  const idsDejaNotifies = new Set(notifies.map((n) => n.clientId));
  const trouverSuivant = (): CandidatListeAttente | undefined => {
    return filtrerEtTrierCandidats(place, listeAttenteComplete).find(
      (c) => c.clientId !== candidat.clientId && !idsDejaNotifies.has(c.clientId)
    );
  };

  const autresExpires: CandidatListeAttente[] = notifies
    .filter((n) => n.holdId !== holdId)
    .map((n) => ({ ...n, statut: 'expire' as const }));

  const suivant = trouverSuivant();
  const suivantNotifie: CandidatListeAttente | null = suivant
    ? {
        ...suivant,
        statut: 'notifie',
        holdId: `hold_flash_${place.siegeId}_${suivant.clientId}_${Date.now()}`,
      }
    : null;

  if (reponse === 'accepte') {
    const gagnant: CandidatListeAttente = { ...candidat, statut: 'confirme' };
    const nouveauxNotifies = suivantNotifie ? [...autresExpires, suivantNotifie] : autresExpires;

    return {
      gagnant,
      nouveauxNotifies,
      message: suivantNotifie
        ? `${candidat.nom} a accepté — suivant notifié`
        : `${candidat.nom} a accepté — place confirmée`,
    };
  }

  if (reponse === 'refuse') {
    const refuse: CandidatListeAttente = { ...candidat, statut: 'refuse' };
    const nouveauxNotifies = suivantNotifie
      ? [...autresExpires, refuse, suivantNotifie]
      : [...autresExpires, refuse];

    return {
      gagnant: null,
      nouveauxNotifies,
      message: suivantNotifie
        ? `${candidat.nom} a refusé — suivant notifié`
        : `${candidat.nom} a refusé — plus de candidats`,
    };
  }

  const expire: CandidatListeAttente = { ...candidat, statut: 'expire' };
  const nouveauxNotifies = suivantNotifie
    ? [...autresExpires, expire, suivantNotifie]
    : [...autresExpires, expire];

  return {
    gagnant: null,
    nouveauxNotifies,
    message: suivantNotifie
      ? `Hold expiré pour ${candidat.nom} — suivant notifié`
      : `Hold expiré — plus de candidats`,
  };
}

/**
 * Configuration par défaut exportée
 */
export { CONFIG_DEFAUT };
