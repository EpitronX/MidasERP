import { and, eq, lt } from "drizzle-orm";
import { db } from "@/db";
import { abonnements, clients, paliersTarifs } from "@/db/schema";

/**
 * Calcule la prochaine date de fin selon le cycle de facturation.
 * Mensuel = +1 mois, Annuel = +1 an (≈ 10 mois payés, D19).
 */
function calculerDateFin(dateDebut: Date, cycleFacturation: "mensuel" | "annuel" | null): Date {
  const fin = new Date(dateDebut);
  if (cycleFacturation === "annuel") {
    fin.setFullYear(fin.getFullYear() + 1);
  } else {
    // mensuel ou null (défaut mensuel)
    fin.setMonth(fin.getMonth() + 1);
  }
  return fin;
}

/**
 * Marque comme expirés les abonnements actifs dont dateFin est passée.
 * Retourne le nombre d'abonnements mis à jour.
 */
async function marquerExpires(): Promise<number> {
  const maintenant = new Date();
  const result = await db
    .update(abonnements)
    .set({ statut: "expire" })
    .where(
      and(
        eq(abonnements.statut, "actif"),
        lt(abonnements.dateFin, maintenant),
      ),
    )
    .returning({ id: abonnements.id });
  return result.length;
}

/**
 * Liste les renouvellements à venir (J-7 et J-1) pour notification.
 * Retourne un tableau d'objets avec les infos pour affichage console.
 */
async function listerRenouvellementsAVenir(): Promise<
  Array<{
    id: string;
    clientNom: string;
    clientEmail: string;
    palier: string;
    cycleFacturation: "mensuel" | "annuel" | null;
    dateFin: Date;
    joursRestants: number;
  }>
> {
  const maintenant = new Date();
  const dans7Jours = new Date(maintenant.getTime() + 7 * 24 * 60 * 60 * 1000);

  const lignes = await db
    .select({
      id: abonnements.id,
      clientNom: clients.nom,
      clientEmail: clients.email,
      palier: abonnements.palier,
      cycleFacturation: abonnements.cycleFacturation,
      dateFin: abonnements.dateFin,
    })
    .from(abonnements)
    .innerJoin(clients, eq(clients.id, abonnements.clientId))
    .where(
      and(
        eq(abonnements.statut, "actif"),
        lt(abonnements.dateFin, dans7Jours),
      ),
    );

  return lignes
    .filter((ligne) => ligne.dateFin !== null)
    .map((ligne) => {
      const joursRestants = Math.ceil(
        (ligne.dateFin!.getTime() - maintenant.getTime()) / (24 * 60 * 60 * 1000),
      );
      return {
        ...ligne,
        dateFin: ligne.dateFin!,
        joursRestants,
      };
    })
    .filter((ligne) => ligne.joursRestants === 7 || ligne.joursRestants === 1);
}

/**
 * Renouvelle automatiquement les abonnements avec miseAJourAutomatique=true
 * dont la dateFin est passée (ou aujourd'hui), en recalculant dateFin.
 * Retourne le nombre d'abonnements renouvelés.
 */
async function renouvelerAutomatiques(): Promise<number> {
  const maintenant = new Date();
  const aRenouveler = await db
    .select({
      id: abonnements.id,
      dateDebut: abonnements.dateDebut,
      cycleFacturation: abonnements.cycleFacturation,
      dateFin: abonnements.dateFin,
    })
    .from(abonnements)
    .where(
      and(
        eq(abonnements.statut, "actif"),
        eq(abonnements.miseAJourAutomatique, true),
        lt(abonnements.dateFin, maintenant),
      ),
    );

  let renouveles = 0;
  for (const abo of aRenouveler) {
    if (!abo.dateFin) continue;
    const nouvelleDateFin = calculerDateFin(abo.dateFin, abo.cycleFacturation);
    await db
      .update(abonnements)
      .set({ dateFin: nouvelleDateFin })
      .where(eq(abonnements.id, abo.id));
    renouveles += 1;
    console.log(
      `Abonnement ${abo.id} renouvelé automatiquement (${abo.cycleFacturation || "mensuel"}), nouvelle dateFin: ${nouvelleDateFin.toISOString().slice(0, 10)}`,
    );
  }
  return renouveles;
}

/**
 * Affiche un résumé des tarifs pour le palier/structure du client (pour logs).
 */
async function obtenirTarifsPalier(
  palier: string,
  typeStructure: string,
): Promise<{ mensuel: string | null; annuel: string | null }> {
  const [tarif] = await db
    .select({ prixMensuel: paliersTarifs.prixMensuel, prixAnnuel: paliersTarifs.prixAnnuel })
    .from(paliersTarifs)
    .where(
      and(
        eq(paliersTarifs.palier, palier as "decouverte" | "essentiel" | "pro" | "custom"),
        eq(paliersTarifs.typeStructure, typeStructure as "association" | "pme" | "tiers_lieu"),
      ),
    )
    .limit(1);
  return {
    mensuel: tarif?.prixMensuel?.toString() ?? null,
    annuel: tarif?.prixAnnuel?.toString() ?? null,
  };
}

async function main() {
  console.log("=== Renouvellement abonnements - Début ===");
  console.log(`Heure: ${new Date().toISOString()}`);

  // 1. Marquer les expirés
  const expires = await marquerExpires();
  if (expires > 0) {
    console.log(`${expires} abonnement(s) marqué(s) expiré(s).`);
  } else {
    console.log("Aucun abonnement à marquer expiré.");
  }

  // 2. Renouveler les automatiques
  const renouveles = await renouvelerAutomatiques();
  if (renouveles > 0) {
    console.log(`${renouveles} abonnement(s) renouvelé(s) automatiquement.`);
  } else {
    console.log("Aucun abonnement à renouveler automatiquement.");
  }

  // 3. Lister les renouvellements à venir (J-7 / J-1)
  const aVenir = await listerRenouvellementsAVenir();
  if (aVenir.length > 0) {
    console.log(`\n--- Renouvellements à venir (J-7 / J-1) ---`);
    for (const abo of aVenir) {
      const [client] = await db
        .select({ typeStructure: clients.typeStructure })
        .from(clients)
        .where(eq(clients.id, abo.id))
        .limit(1);
      const tarifs = await obtenirTarifsPalier(abo.palier, client?.typeStructure ?? "");
      const cycleLabel = abo.cycleFacturation === "annuel" ? "annuel" : "mensuel";
      const prix = cycleLabel === "annuel" ? tarifs.annuel : tarifs.mensuel;
      console.log(
        `[J-${abo.joursRestants}] Client: ${abo.clientNom} (${abo.clientEmail}) | Palier: ${abo.palier} | Cycle: ${cycleLabel} | Prix: ${prix ?? "N/A"} € | Fin: ${abo.dateFin.toISOString().slice(0, 10)}`,
      );
    }
  } else {
    console.log("Aucun renouvellement à J-7 ou J-1.");
  }

  console.log("=== Renouvellement abonnements - Fin ===");
}

main()
  .then(() => process.exit(0))
  .catch((erreur) => {
    console.error("Erreur lors du renouvellement des abonnements:", erreur);
    process.exit(1);
  });