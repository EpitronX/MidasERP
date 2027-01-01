/**
 * Helper pur pour le reset mensuel des quotas SAV.
 *
 * Modèle de quota SAV (registre central) :
 * - Le "compteur" mensuel est implicite : `obtenirQuotaSav` compte les tickets
 *   dont `created_at >= debutMoisCourant()` (voir src/lib/sav-quota.ts).
 * - Il n'y a pas de colonne compteur à remettre à zéro en base : le passage au
 *   nouveau mois réinitialise naturellement la fenêtre de comptage.
 * - Le plafond est porté par `abonnements.plafond_tickets_sav_negocie`
 *   (prioritaire, palier Custom) ou `paliers_tarifs.plafond_tickets_sav_par_mois`
 *   via le couple (abonnements.palier, clients.type_structure).
 *
 * Ce module fournit la logique pure de "rollover" mensuel : à partir d'un
 * instantané des clients et de leur volume du mois écoulé, il produit le
 * résultat du reset (clients traités / erreurs) sans accès base.
 */

export type SnapshotQuotaSavClient = {
  clientId: string;
  /** Nombre de tickets SAV créés durant le mois qui vient de se terminer. */
  ticketsMoisPrecedent: number;
};

export type ResultatResetSavQuotas = {
  reset: number;
  clients: string[];
  erreurs: string[];
};

/** Premier instant (UTC) du mois de la date de référence. */
export function debutMois(reference: Date): Date {
  return new Date(Date.UTC(reference.getUTCFullYear(), reference.getUTCMonth(), 1));
}

/** Premier instant (UTC) du mois précédent la date de référence. */
export function debutMoisPrecedent(reference: Date): Date {
  return new Date(Date.UTC(reference.getUTCFullYear(), reference.getUTCMonth() - 1, 1));
}

/**
 * Libellé AAAA-MM du mois de référence (UTC), utile pour les logs/rapports.
 */
export function libelleMois(reference: Date): string {
  const annee = reference.getUTCFullYear();
  const mois = String(reference.getUTCMonth() + 1).padStart(2, "0");
  return `${annee}-${mois}`;
}

/**
 * Calcule le résultat du reset mensuel des quotas SAV.
 *
 * Pur (pas de DB) : prend un instantané des compteurs par client pour le mois
 * écoulé et retourne le bilan du rollover. Un `clientId` fourni restreint le
 * traitement à ce client (utile pour un rejeu ciblé).
 *
 * Signature flexible (helper pur testable) :
 * - `resetSavQuotasMensuel(snapshots, clientId?)` : usage script/cron (données injectées)
 * - `resetSavQuotasMensuel(clientId?)` : forme demandée (sans données => aucun snapshot)
 *
 * Règles :
 * - clientId manquant/vide => erreur (entrée ignorée, non comptée comme reset)
 * - compteur négatif ou non fini => erreur (entrée ignorée)
 * - doublon de clientId (dans le périmètre) => erreur sur le doublon, premier conservé
 * - filtre clientId : seuls les snapshots correspondants sont traités ; si aucun
 *   ne correspond, retourne une erreur explicite.
 */
export function resetSavQuotasMensuel(
  clientIdOrSnapshots?: string | SnapshotQuotaSavClient[],
  snapshotsOrClientId?: SnapshotQuotaSavClient[] | string,
): ResultatResetSavQuotas {
  let snapshots: SnapshotQuotaSavClient[];
  let clientId: string | undefined;

  if (Array.isArray(clientIdOrSnapshots)) {
    snapshots = clientIdOrSnapshots;
    clientId = typeof snapshotsOrClientId === "string" ? snapshotsOrClientId : undefined;
  } else {
    clientId = typeof clientIdOrSnapshots === "string" ? clientIdOrSnapshots : undefined;
    snapshots = Array.isArray(snapshotsOrClientId) ? snapshotsOrClientId : [];
  }
  const erreurs: string[] = [];
  const clients: string[] = [];
  const vus = new Set<string>();

  const cible = clientId?.trim() || undefined;
  const source = cible
    ? snapshots.filter((s) => s.clientId === cible)
    : snapshots;

  if (cible && source.length === 0) {
    erreurs.push(`Client "${cible}" introuvable dans les instantanés fournis`);
    return { reset: 0, clients, erreurs };
  }

  for (const snapshot of source) {
    const id = snapshot.clientId?.trim();
    if (!id) {
      erreurs.push("Instantané ignoré : clientId manquant");
      continue;
    }
    if (vus.has(id)) {
      erreurs.push(`Client "${id}" en doublon : entrée ignorée`);
      continue;
    }
    if (!Number.isFinite(snapshot.ticketsMoisPrecedent) || snapshot.ticketsMoisPrecedent < 0) {
      erreurs.push(
        `Client "${id}" : compteur ticketsMoisPrecedent invalide (${String(snapshot.ticketsMoisPrecedent)})`,
      );
      continue;
    }

    vus.add(id);
    clients.push(id);
  }

  return {
    reset: clients.length,
    clients,
    erreurs,
  };
}
