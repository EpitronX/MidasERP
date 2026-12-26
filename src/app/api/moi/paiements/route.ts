import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { paiements, evenements, utilisateurs } from "@/db/schema-metier";
import { obtenirSession } from "@/lib/autorisation";

// Libre-service "artiste" : uniquement ses propres paiements, jamais ceux
// des autres artistes.
export async function GET(request: NextRequest) {
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }
  if (session.role !== "artiste") {
    return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
  }

  const [utilisateur] = await db
    .select({ artisteId: utilisateurs.artisteId })
    .from(utilisateurs)
    .where(eq(utilisateurs.id, session.userId))
    .limit(1);

  if (!utilisateur?.artisteId) {
    return NextResponse.json([]);
  }

  const liste = await db
    .select({
      id: paiements.id,
      montantSaisi: paiements.montantSaisi,
      montantCalcule: paiements.montantCalcule,
      factureRecue: paiements.factureRecue,
      dateVersement: paiements.dateVersement,
      evenementNom: evenements.nom,
    })
    .from(paiements)
    .leftJoin(evenements, eq(paiements.evenementId, evenements.id))
    .where(eq(paiements.artisteId, utilisateur.artisteId))
    .orderBy(desc(paiements.dateVersement));

  return NextResponse.json(liste);
}
