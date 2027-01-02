import { and, eq, type SQL } from "drizzle-orm";
import type { AnyPgColumn, PgTable } from "drizzle-orm/pg-core";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { consignerAudit } from "@/lib/audit";
import { estViolationContrainteFk } from "@/lib/erreurs-postgres";

type TableAvecId = PgTable & { id: AnyPgColumn };
type TableVersionnee = TableAvecId & { version: AnyPgColumn };

// Lit l'identifiant d'une ligne renvoyée par Drizzle sans assertion de type :
// toutes les tables métier exposent une colonne `id` de type uuid (chaîne).
function extraireId(ligne: unknown): string {
  if (typeof ligne === "object" && ligne !== null && "id" in ligne) {
    const id: unknown = ligne.id;
    if (typeof id === "string") return id;
  }
  throw new Error("Ligne sans identifiant exploitable pour le journal d'audit");
}

// Lit le numéro de version d'une ligne (colonne `version`, entier positif).
function extraireVersion(ligne: unknown): number {
  if (typeof ligne === "object" && ligne !== null && "version" in ligne) {
    const version: unknown = ligne.version;
    if (typeof version === "number") return version;
  }
  throw new Error("Ligne sans numéro de version exploitable");
}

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
      entiteId: extraireId(cree),
      apres: cree,
    });

    return cree;
  });
}

export type ResultatModification =
  | { statut: "ok"; donnee: unknown }
  | { statut: "introuvable" }
  | { statut: "conflit"; actuel: unknown };

/**
 * Modifie une ligne sous verrouillage optimiste : la mise à jour n'a lieu
 * que si `versionAttendue` correspond encore au numéro de version en base
 * (colonne "version", ajoutée par la migration 0031). Si une autre requête
 * a modifié la ligne entre temps, renvoie "conflit" avec l'état actuel
 * plutôt que d'écraser silencieusement la modification concurrente.
 * Journalise l'audit (avant/après) dans la même transaction que l'écriture.
 * `conditionAcces` (facultative) ajoute le filtrage par enregistrement (RLS
 * applicative, voir src/lib/rls.ts) : une ligne hors périmètre est traitée
 * comme introuvable, comme avant le verrouillage optimiste.
 */
export async function modifierAvecAudit(
  request: NextRequest,
  table: TableVersionnee,
  tableNom: string,
  id: string,
  versionAttendue: number,
  valeurs: Record<string, unknown>,
  conditionAcces?: SQL,
): Promise<ResultatModification> {
  return db.transaction(async (tx) => {
    const conditionLecture = conditionAcces
      ? and(eq(table.id, id), conditionAcces)
      : eq(table.id, id);
    const [avant] = await tx.select().from(table).where(conditionLecture).limit(1);

    if (!avant) return { statut: "introuvable" };

    if (extraireVersion(avant) !== versionAttendue) {
      return { statut: "conflit", actuel: avant };
    }

    const conditionEcriture = conditionAcces
      ? and(eq(table.id, id), eq(table.version, versionAttendue), conditionAcces)
      : and(eq(table.id, id), eq(table.version, versionAttendue));
    const [apres] = await tx
      .update(table)
      .set({ ...valeurs, version: versionAttendue + 1 })
      .where(conditionEcriture)
      .returning();

    if (!apres) {
      // Course concurrente entre la lecture et l'écriture ci-dessus : une
      // autre transaction a changé la version entre les deux.
      const [actuel] = await tx.select().from(table).where(conditionLecture).limit(1);
      return { statut: "conflit", actuel: actuel ?? null };
    }

    await consignerAudit(tx, request, {
      action: "modification",
      table: tableNom,
      entiteId: id,
      avant,
      apres,
    });

    return { statut: "ok", donnee: apres };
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
  { statut: "ok" } | { statut: "introuvable" } | { statut: "conflit_fk" };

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
    const [avant] = await tx.select().from(table).where(eq(table.id, id)).limit(1);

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
