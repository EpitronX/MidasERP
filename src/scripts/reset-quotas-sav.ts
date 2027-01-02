import { and, count, eq, gte, lt } from "drizzle-orm";
import { db } from "@/db";
import { abonnements, tickets } from "@/db/schema";
import {
  debutMois,
  debutMoisPrecedent,
  libelleMois,
  resetSavQuotasMensuel,
  type SnapshotQuotaSavClient,
} from "@/lib/sav-quota-reset";

/**
 * Construit les instantanés de quota SAV par client pour le mois écoulé.
 * Périmètre : clients disposant d'un abonnement (registre), car le plafond SAV
 * est défini par l'abonnement/palier (voir src/lib/sav-quota.ts).
 * Le compteur "tickets du mois précédent" est calculé depuis la table `tickets`
 * (colonnes client_id, created_at, statut) — toute création de ticket compte
 * dans la fenêtre mensuelle, quel que soit son statut.
 */
async function collecterSnapshots(
  maintenant: Date,
  clientId?: string,
): Promise<SnapshotQuotaSavClient[]> {
  const debutPrec = debutMoisPrecedent(maintenant);
  const debutCourant = debutMois(maintenant);

  // Clients concernés : ceux qui ont un abonnement (périmètre quota SAV).
  const lignesAbonnements = await db
    .select({ clientId: abonnements.clientId })
    .from(abonnements)
    .where(clientId ? eq(abonnements.clientId, clientId) : undefined);

  // Déduplique les clientIds (un client peut avoir plusieurs lignes d'abonnement historiques).
  const clientIds = Array.from(new Set(lignesAbonnements.map((l) => l.clientId)));
  if (clientIds.length === 0) return [];

  const snapshots: SnapshotQuotaSavClient[] = [];
  for (const id of clientIds) {
    const [row] = await db
      .select({ valeur: count() })
      .from(tickets)
      .where(
        and(
          eq(tickets.clientId, id),
          gte(tickets.createdAt, debutPrec),
          lt(tickets.createdAt, debutCourant),
        ),
      );
    snapshots.push({
      clientId: id,
      ticketsMoisPrecedent: Number(row?.valeur ?? 0),
    });
  }

  return snapshots;
}

async function main() {
  const maintenant = new Date();
  const moisCourant = libelleMois(maintenant);
  const moisPrecedent = libelleMois(debutMoisPrecedent(maintenant));
  const clientIdCible = process.env.SAV_RESET_CLIENT_ID?.trim() || undefined;

  console.log("=== Reset quotas SAV (mensuel) - Début ===");
  console.log(`Heure: ${maintenant.toISOString()}`);
  console.log(`Rollover: ${moisPrecedent} -> ${moisCourant}${clientIdCible ? ` (client ${clientIdCible})` : ""}`);

  const snapshots = await collecterSnapshots(maintenant, clientIdCible);
  const result = resetSavQuotasMensuel(snapshots, clientIdCible);

  console.log(
    JSON.stringify({
      timestamp: maintenant.toISOString(),
      action: "sav-quota-reset",
      moisPrecedent,
      moisCourant,
      result,
    }),
  );

  if (result.erreurs.length > 0) {
    console.error(`Erreurs (${result.erreurs.length}): ${result.erreurs.join(" | ")}`);
  }

  console.log(`Clients traités: ${result.reset}`);
  console.log("=== Reset quotas SAV (mensuel) - Fin ===");

  // Code de sortie non nul si erreurs bloquantes (aucun reset alors qu'une cible était demandée)
  if (result.reset === 0 && result.erreurs.length > 0) {
    process.exit(1);
  }
}

main()
  .then(() => process.exit(0))
  .catch((erreur) => {
    console.error(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        action: "sav-quota-reset",
        erreur: (erreur as Error).message,
        stack: (erreur as Error).stack,
      }),
    );
    process.exit(1);
  });
