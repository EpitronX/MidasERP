// Lancé chaque nuit par le conteneur cron (voir Dockerfile, cible "cron").
// Deux volets, tous deux additifs et sans suppression physique de
// données :
//
// 1. Corbeille expirée (30 jours, choix D2) : les lignes retirées
//    (supprime_le renseigné) depuis plus de 30 jours sont déplacées vers
//    archives.lignes (src/db/schema-archives.ts), puis retirées de la
//    table active. Si d'autres lignes actives les référencent encore
//    (contrainte de clé étrangère), l'archivage de cette ligne est
//    reporté à la prochaine exécution plutôt que d'échouer : il arrive
//    qu'une ligne retirée reste référencée par une autre ligne active non
//    retirée.
//
// 2. Écritures anciennes (choix D3) : paiements et mouvements actifs plus
//    anciens que ARCHIVAGE_ECRITURES_ANCIENNES_ANNEES sont déplacés de la
//    même façon, pour préserver la vitesse des requêtes courantes sur ces
//    deux tables (les plus volumineuses). Désactivé par défaut (variable
//    absente) : l'activer est une décision à prendre par client, pas un
//    comportement par défaut qui ferait disparaître des écritures
//    comptables sans action explicite.
import { and, eq, isNotNull, isNull, lt } from "drizzle-orm";
import { db } from "@/db";
import { mouvements, paiements } from "@/db/schema-metier";
import { lignesArchivees } from "@/db/schema-archives";
import { ENTITES_CORBEILLE } from "@/lib/corbeille";
import { estViolationContrainteFk } from "@/lib/api";

const TRENTE_JOURS_MS = 30 * 24 * 60 * 60 * 1000;

async function archiverLigne(
  entite: string,
  identifiantOrigine: string,
  donnees: Record<string, unknown>,
  raison: "corbeille_expiree" | "ecriture_ancienne",
  supprimerLigne: () => Promise<unknown>,
): Promise<"archive" | "reporte"> {
  try {
    await db.transaction(async (tx) => {
      await tx.insert(lignesArchivees).values({
        entite,
        identifiantOrigine,
        donnees,
        raison,
      });
      await supprimerLigne();
    });
    return "archive";
  } catch (erreur) {
    if (estViolationContrainteFk(erreur)) {
      return "reporte";
    }
    throw erreur;
  }
}

async function archiverCorbeilleExpiree(): Promise<void> {
  const seuil = new Date(Date.now() - TRENTE_JOURS_MS);
  let archivees = 0;
  let reportees = 0;

  for (const def of ENTITES_CORBEILLE) {
    const lignes = await db
      .select()
      .from(def.table)
      .where(
        and(isNotNull(def.table.supprimeLe), lt(def.table.supprimeLe, seuil)),
      );

    for (const ligne of lignes) {
      const l = ligne as Record<string, unknown>;
      const resultat = await archiverLigne(
        def.cle,
        String(l.id),
        l,
        "corbeille_expiree",
        () => db.delete(def.table).where(eq(def.table.id, String(l.id))),
      );
      if (resultat === "archive") archivees += 1;
      else reportees += 1;
    }
  }

  console.log(
    `[archiver-donnees] corbeille expirée : ${archivees} ligne(s) archivée(s), ${reportees} reportée(s) (encore référencée(s)).`,
  );
}

async function archiverEcrituresAnciennes(): Promise<void> {
  const annees = Number(process.env.ARCHIVAGE_ECRITURES_ANCIENNES_ANNEES);
  if (!annees || annees <= 0) {
    console.log(
      "[archiver-donnees] ARCHIVAGE_ECRITURES_ANCIENNES_ANNEES non configuré : écritures anciennes non archivées.",
    );
    return;
  }

  const seuil = new Date();
  seuil.setFullYear(seuil.getFullYear() - annees);
  const seuilTexte = seuil.toISOString().slice(0, 10);

  let archivees = 0;
  let reportees = 0;

  for (const [cle, table, colonneDate] of [
    ["paiements", paiements, paiements.dateVersement],
    ["mouvements", mouvements, mouvements.date],
  ] as const) {
    const lignes = await db
      .select()
      .from(table)
      .where(
        and(isNull(table.supprimeLe), lt(colonneDate, seuilTexte)),
      );

    for (const ligne of lignes) {
      const l = ligne as Record<string, unknown>;
      const resultat = await archiverLigne(
        cle,
        String(l.id),
        l,
        "ecriture_ancienne",
        () => db.delete(table).where(eq(table.id, String(l.id))),
      );
      if (resultat === "archive") archivees += 1;
      else reportees += 1;
    }
  }

  console.log(
    `[archiver-donnees] écritures anciennes (> ${annees} ans) : ${archivees} ligne(s) archivée(s), ${reportees} reportée(s).`,
  );
}

async function executer() {
  await archiverCorbeilleExpiree();
  await archiverEcrituresAnciennes();
}

executer()
  .then(() => process.exit(0))
  .catch((erreur) => {
    console.error("[archiver-donnees] échec :", erreur);
    process.exit(1);
  });
