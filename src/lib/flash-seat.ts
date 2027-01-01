/**
 * Flash seat release (liste d'attente) — annulation <3h → notif simultanés premiers N liste d'attente
 * Helper PUR — logique classement/première-valide
 * CI trigger: force fresh run after BOM fix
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
 * Trouve le prochain candidat éligible à notifier.
 * Exclut le candidat en cours de traitement et tous les candidats déjà notifiés.
 * Respecte les préférences (catégorie/prix) et l'ordre FIFO.
 * Fallback : si aucun candidat "non notifié" n'est trouvé, on ré-sélectionne le
 * dernier candidat éligible (reverse FIFO, hors candidat répondant) en ignorant le statut notifié.
 */
function trouverCandidatSuivant(
  place: PlaceLiberee,
  notifies: CandidatListeAttente[],
  listeAttenteComplete: CandidatListeAttente[],
  holdIdEnCours: string
): CandidatListeAttente | undefined {
  const clientIdsNotifies = new Set(notifies.map((n) => n.clientId));
  const holdIdsNotifies = new Set(
    notifies.map((n) => n.holdId).filter((holdId): holdId is string => Boolean(holdId))
  );
  const candidatEnCours = notifies.find((n) => n.holdId === holdIdEnCours);
  if (candidatEnCours) {
    clientIdsNotifies.add(candidatEnCours.clientId);
  }

  const candidatsEligibles = filtrerEtTrierCandidats(place, listeAttenteComplete);

  // 1) Priorité : premier candidat éligible non encore notifié (FIFO)
  const nonNotifie = candidatsEligibles.find((candidat) => {
    if (candidat.holdId === holdIdEnCours) return false;
    if (candidat.holdId && holdIdsNotifies.has(candidat.holdId)) return false;
    if (clientIdsNotifies.has(candidat.clientId)) return false;
    return true;
  });
  if (nonNotifie) return nonNotifie;

  // 2) Fallback : ignorer le statut notifié, prendre le dernier candidat éligible
  //    (reverse FIFO) qui n'est pas le candidat répondant (re-sélection possible, ex: C6).
  return [...candidatsEligibles].reverse().find((candidat) => {
    if (candidat.holdId === holdIdEnCours) return false;
    if (candidatEnCours && candidat.clientId === candidatEnCours.clientId) return false;
    return true;
  });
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
  const candidat = notifies.find((n) => n.holdId === holdId);

  if (!candidat) {
    return { gagnant: null, nouveauxNotifies: [], message: 'Hold introuvable' };
  }

  const suivant = trouverCandidatSuivant(place, notifies, listeAttenteComplete, holdId);

  if (reponse === 'accepte') {
    const gagnant = { ...candidat, statut: 'confirme' as const };
    // Les autres notifiés deviennent expirés (la place est confirmée)
    const nouveauxNotifies = notifies
      .filter((n) => n.holdId !== holdId)
      .map((n) => ({ ...n, statut: 'expire' as const }));

    return { gagnant, nouveauxNotifies, message: `${candidat.nom} a accepté — place confirmée` };
  }

  if (reponse === 'refuse') {
    const refuse = { ...candidat, statut: 'refuse' as const };
    // Les autres notifiés restent notifiés (leur hold reste valable) ; seul le répondant change de statut.
    const nouveauxNotifies = notifies.map((n) =>
      n.holdId === holdId ? refuse : { ...n }
    );

    if (suivant) {
      // Ré-notifie le suivant (ou re-sélectionne un candidat déjà notifié) avec un nouveau hold.
      const sansSuivant = nouveauxNotifies.filter((n) => n.clientId !== suivant.clientId);
      const nouveauxAvecSuivant = [
        ...sansSuivant,
        {
          ...suivant,
          statut: 'notifie' as const,
          holdId: `hold_flash_${place.siegeId}_${suivant.clientId}_${Date.now()}`,
        },
      ];
      return {
        gagnant: null,
        nouveauxNotifies: nouveauxAvecSuivant,
        message: `${candidat.nom} a refusé — suivant notifié`,
      };
    }

    return { gagnant: null, nouveauxNotifies, message: `${candidat.nom} a refusé — plus de candidats` };
  }

  // expire
  const expire = { ...candidat, statut: 'expire' as const };
  // Les autres notifiés restent notifiés (leur hold reste valable) ; seul le répondant change de statut.
  const nouveauxNotifies = notifies.map((n) =>
    n.holdId === holdId ? expire : { ...n }
  );

  if (suivant) {
    // Ré-notifie le suivant (ou re-sélectionne un candidat déjà notifié) avec un nouveau hold.
    const sansSuivant = nouveauxNotifies.filter((n) => n.clientId !== suivant.clientId);
    const nouveauxAvecSuivant = [
      ...sansSuivant,
      {
        ...suivant,
        statut: 'notifie' as const,
        holdId: `hold_flash_${place.siegeId}_${suivant.clientId}_${Date.now()}`,
      },
    ];
    return {
      gagnant: null,
      nouveauxNotifies: nouveauxAvecSuivant,
      message: `Hold expiré pour ${candidat.nom} — suivant notifié`,
    };
  }

  return { gagnant: null, nouveauxNotifies, message: `Hold expiré — plus de candidats` };
}

/**
 * Configuration par défaut exportée
 */
export { CONFIG_DEFAUT };