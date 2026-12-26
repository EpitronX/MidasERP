import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db";
import { documents, utilisateurs } from "@/db/schema-metier";
import { obtenirSession } from "@/lib/autorisation";
import { gedActive } from "@/lib/ged-activation";

// Libre-service "artiste" : uniquement ses propres contrats et attestations
// signés, jamais les factures, relevés bancaires ou documents d'un autre
// artiste (même logique que /mes-evenements et /mes-paiements).
export async function GET(request: NextRequest) {
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }
  if (session.role !== "artiste") {
    return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
  }
  if (!(await gedActive())) {
    return NextResponse.json([]);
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
      id: documents.id,
      nom: documents.nom,
      typeDocument: documents.typeDocument,
      dateDocument: documents.dateDocument,
      statutSignature: documents.statutSignature,
    })
    .from(documents)
    .where(
      and(
        eq(documents.artisteId, utilisateur.artisteId),
        inArray(documents.typeDocument, ["contrat", "attestation"]),
        isNull(documents.retireLe),
      ),
    )
    .orderBy(desc(documents.dateDocument));

  return NextResponse.json(liste);
}
