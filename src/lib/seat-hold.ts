/**
 * Seat hold timer (réservation temporaire) — verrou places délai configurable → expiration auto
 * Helper PUR — logique pure d'expiration/états
 */

export type SiegeHold = {
  siegeId: string;              // identifiant place
  holdId: string;               // identifiant unique du hold
  dateDebut: string;            // ISO timestamp
  dateExpiration: string;       // ISO timestamp
  statut: 'actif' | 'expire' | 'confirme' | 'libere';
  clientId?: string;            // identifiant client (optionnel)
  metadata?: Record<string, unknown>;
};

export type ConfigSeatHold = {
  dureeMinutes: number;         // défaut 72h = 4320 min
  nettoyageAuto: boolean;       // défaut true
};

const DUREE_DEFAUT_MINUTES = 72 * 60; // 72h

/**
 * Génère un ID unique pour hold
 */
function genererHoldId(): string {
  return `hold_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Calcule la date d'expiration
 */
function calculerExpiration(dureeMinutes: number, baseDate: Date = new Date()): string {
  const date = new Date(baseDate);
  date.setUTCMinutes(date.getUTCMinutes() + dureeMinutes);
  return date.toISOString();
}

/**
 * Vérifie si un hold est expiré
 */
export function estHoldExpire(hold: SiegeHold, maintenant: Date = new Date()): boolean {
  if (hold.statut !== 'actif') return true;
  return new Date(hold.dateExpiration) <= maintenant;
}

/**
 * Crée un nouveau hold sur une place
 */
export function creerHold(
  siegeId: string,
  config: Partial<ConfigSeatHold> = {},
  clientId?: string,
  metadataOrMaintenant?: Record<string, unknown> | Date,
  maintenant?: Date
): SiegeHold {
  const baseDate =
    maintenant ?? (metadataOrMaintenant instanceof Date ? metadataOrMaintenant : new Date());
  const metadata = metadataOrMaintenant instanceof Date ? undefined : metadataOrMaintenant;
  const duree = config.dureeMinutes ?? DUREE_DEFAUT_MINUTES;

  return {
    siegeId,
    holdId: genererHoldId(),
    dateDebut: baseDate.toISOString(),
    dateExpiration: calculerExpiration(duree, baseDate),
    statut: 'actif',
    clientId,
    metadata,
  };
}

/**
 * Confirme un hold (transforme en réservation définitive)
 */
export function confirmerHold(hold: SiegeHold, maintenant: Date = new Date()): SiegeHold {
  if (hold.statut !== 'actif') {
    throw new Error(`Impossible de confirmer un hold ${hold.statut}`);
  }
  if (estHoldExpire(hold, maintenant)) {
    throw new Error('Hold expiré');
  }
  return { ...hold, statut: 'confirme' };
}

/**
 * Libère un hold manuellement
 */
export function libererHold(hold: SiegeHold): SiegeHold {
  if (hold.statut === 'expire' || hold.statut === 'libere') return hold;
  return { ...hold, statut: 'libere' };
}

/**
 * Nettoie les holds expirés (passe en 'expire')
 */
export function nettoyerHoldsExpires(holds: SiegeHold[], maintenant: Date = new Date()): SiegeHold[] {
  return holds.map((h) =>
    h.statut === 'actif' && estHoldExpire(h, maintenant)
      ? { ...h, statut: 'expire' }
      : h
  );
}

/**
 * Filtre les holds actifs non expirés
 */
export function getHoldsActifs(holds: SiegeHold[], maintenant: Date = new Date()): SiegeHold[] {
  return holds.filter((h) => h.statut === 'actif' && !estHoldExpire(h, maintenant));
}

/**
 * Temps restant en minutes pour un hold actif
 */
export function tempsRestantMinutes(hold: SiegeHold, maintenant: Date = new Date()): number {
  if (hold.statut !== 'actif') return 0;
  const diff = new Date(hold.dateExpiration).getTime() - maintenant.getTime();
  return Math.max(0, Math.ceil(diff / 60000));
}

/**
 * Vérifie si une place est disponible (pas de hold actif)
 */
export function siegeDisponible(siegeId: string, holds: SiegeHold[], maintenant: Date = new Date()): boolean {
  return !holds.some((h) => h.siegeId === siegeId && h.statut === 'actif' && !estHoldExpire(h, maintenant));
}

/**
 * Trouve le hold actif pour une place
 */
export function trouverHoldActif(siegeId: string, holds: SiegeHold[], maintenant: Date = new Date()): SiegeHold | null {
  return holds.find((h) => h.siegeId === siegeId && h.statut === 'actif' && !estHoldExpire(h, maintenant)) || null;
}

/**
 * Alias compat (nom attendu par certains tests)
 */
export const nettoyerHoldsExpir = nettoyerHoldsExpires;

/**
 * Configuration par défaut exportée
 */
export { DUREE_DEFAUT_MINUTES };
