import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import type { AnyPgColumn, PgTable } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { verifierDroit } from "@/lib/autorisation";

// Code d'erreur Postgres pour une violation de contrainte de clé étrangère.
const CODE_CONTRAINTE_FK = "23503";
const CODE_VIOLATION_UNICITE = "23505";

export function estViolationContrainteFk(erreur: unknown): boolean {
  return estErreurPostgres(erreur, CODE_CONTRAINTE_FK);
}

export function estViolationUniciteEmail(erreur: unknown): boolean {
  return estErreurPostgres(erreur, CODE_VIOLATION_UNICITE);
}

function estErreurPostgres(erreur: unknown, code: string): boolean {
  return (
    typeof erreur === "object" &&
    erreur !== null &&
    "code" in erreur &&
    (erreur as { code?: unknown }).code === code
  );
}

/**
 * Supprime une ligne par id, après vérification du droit "suppression" sur
 * la table. Renvoie 409 (plutôt qu'une erreur 500) si d'autres lignes
 * référencent encore cette ligne (contrainte de clé étrangère).
 */
export async function supprimerParId(
  request: NextRequest,
  droitTable: string,
  table: PgTable & { id: AnyPgColumn },
  id: string,
) {
  const refus = verifierDroit(request, droitTable, "suppression");
  if (refus) return refus;

  try {
    const [supprime] = await db
      .delete(table)
      .where(eq(table.id, id))
      .returning();

    if (!supprime) {
      return NextResponse.json({ error: "Introuvable" }, { status: 404 });
    }

    return new NextResponse(null, { status: 204 });
  } catch (erreur) {
    if (estViolationContrainteFk(erreur)) {
      return NextResponse.json(
        {
          error:
            "Suppression impossible : d'autres données sont encore rattachées à cette ligne.",
        },
        { status: 409 },
      );
    }
    throw erreur;
  }
}
