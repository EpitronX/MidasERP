import { NextRequest, NextResponse } from "next/server";
import type { AnyPgColumn, PgTable } from "drizzle-orm/pg-core";
import { verifierDroit } from "@/lib/autorisation";
import { supprimerAvecAudit } from "@/lib/ecriture-auditee";

export {
  estViolationContrainteFk,
  estViolationUniciteEmail,
} from "@/lib/erreurs-postgres";

/**
 * Supprime une ligne par id, après vérification du droit "suppression" sur
 * la table. Journalise l'audit (valeurs "avant") et renvoie 409 (plutôt
 * qu'une erreur 500) si d'autres lignes référencent encore cette ligne
 * (contrainte de clé étrangère). Voir src/lib/ecriture-auditee.ts.
 */
export async function supprimerParId(
  request: NextRequest,
  droitTable: string,
  table: PgTable & { id: AnyPgColumn },
  id: string,
) {
  const refus = verifierDroit(request, droitTable, "suppression");
  if (refus) return refus;

  const resultat = await supprimerAvecAudit(request, table, droitTable, id);

  switch (resultat.statut) {
    case "introuvable":
      return NextResponse.json({ error: "Introuvable" }, { status: 404 });
    case "conflit_fk":
      return NextResponse.json(
        {
          error:
            "Suppression impossible : d'autres données sont encore rattachées à cette ligne.",
        },
        { status: 409 },
      );
    case "ok":
      return new NextResponse(null, { status: 204 });
  }
}
