import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import type { AnyPgColumn, PgTable } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { consignerAudit } from "@/lib/audit";
import { estViolationContrainteFk } from "@/lib/erreurs-postgres";

type TableAvecId = PgTable & { id: AnyPgColumn };
type TableVersionnee = TableAvecId & { version: AnyPgColumn };

/**
 * Crée une ligne et journalise l'audit (valeurs "après") dans la même
 * transaction : l'écriture et sa trace d'audit ne peuvent pas diverger.
 */
export async function creerAvecAudit<Table extends TableAvecId>(
  request: NextRequest,
  table: Table,
  tableNom: string,
  valeurs: Table["$inferInsert"],
): Promise<Table["$inferSelect"]> {
  return db.transaction(async (tx) => {
    const [cree] = await tx.insert(table).values(valeurs).returning();

    await consignerAudit(tx, request, {
      action: "creation",
      table: tableNom,
      entiteId: (cree as { id: string }).id,
      apres: cree,
    });

    return cree as Table["$inferSelect"];
  });
}

export type ResultatModification<T> =
  | { statut: "ok"; donnee: T }
  | { statut: "introuvable" }
  | { statut: "conflit"; actuel: T };

/**
 * Modifie une ligne sous verrouillage optimiste : la mise à jour n'a lieu
 * que si `versionAttendue` correspond encore au numéro de version en base
 * (colonne "version", ajoutée par la migration 0022). Si une autre requête
 * a modifié la ligne entre temps, renvoie "conflit" avec l'état actuel
 * plutôt que d'écraser silencieusement la modification concurrente.
 * Journalise l'audit (avant/après) dans la même transaction que l'écriture.
 */
export async function modifierAvecAudit<
  Row extends { id: string; version: number },
>(
  request: NextRequest,
  table: TableVersionnee,
  tableNom: string,
  id: string,
  versionAttendue: number,
  valeurs: Record<string, unknown>,
): Promise<ResultatModification<Row>> {
  return db.transaction(async (tx) => {
    const [avant] = await tx
      .select()
      .from(table)
      .where(eq(table.id, id))
      .limit(1);

    if (!avant) return { statut: "introuvable" };

    const ligneAvant = avant as Row;
    if ((ligneAvant as { version: number }).version !== versionAttendue) {
      return { statut: "conflit", actuel: ligneAvant };
    }

    const [apres] = await tx
      .update(table)
      .set({ ...valeurs, version: versionAttendue + 1 })
      .where(and(eq(table.id, id), eq(table.version, versionAttendue)))
      .returning();

    if (!apres) {
      // Course concurrente entre la lecture et l'écriture ci-dessus : une
      // autre transaction a changé la version entre les deux.
      const [actuel] = await tx
        .select()
        .from(table)
        .where(eq(table.id, id))
        .limit(1);
      return { statut: "conflit", actuel: actuel as Row };
    }

    await consignerAudit(tx, request, {
      action: "modification",
      table: tableNom,
      entiteId: id,
      avant,
      apres,
    });

    return { statut: "ok", donnee: apres as Row };
  });
}

export function reponseConflitVersion(actuel: unknown) {
  return NextResponse.json(
    {
      error:
        "Cette fiche a été modifiée entre-temps par quelqu'un d'autre. Rechargez-la avant de réessayer.",
      actuel,
    },
    { status: 409 },
  );
}

export type ResultatSuppression =
  | { statut: "ok" }
  | { statut: "introuvable" }
  | { statut: "conflit_fk" };

/**
 * Supprime une ligne par id et journalise l'audit (valeurs "avant") dans la
 * même transaction. Renvoie "conflit_fk" (plutôt que de laisser remonter
 * une erreur 500) si d'autres lignes référencent encore cette ligne.
 */
export async function supprimerAvecAudit(
  request: NextRequest,
  table: TableAvecId,
  tableNom: string,
  id: string,
): Promise<ResultatSuppression> {
  return db.transaction(async (tx) => {
    const [avant] = await tx
      .select()
      .from(table)
      .where(eq(table.id, id))
      .limit(1);

    if (!avant) return { statut: "introuvable" };

    try {
      await tx.delete(table).where(eq(table.id, id));
    } catch (erreur) {
      if (estViolationContrainteFk(erreur)) {
        return { statut: "conflit_fk" };
      }
      throw erreur;
    }

    await consignerAudit(tx, request, {
      action: "suppression",
      table: tableNom,
      entiteId: id,
      avant,
    });

    return { statut: "ok" };
  });
}
