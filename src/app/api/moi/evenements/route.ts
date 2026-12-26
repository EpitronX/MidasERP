import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  evenements,
  evenementsArtistes,
  utilisateurs,
} from "@/db/schema-metier";
import { obtenirSession } from "@/lib/autorisation";

// Libre-service "artiste" : uniquement ses propres dates, jamais celles des
// autres artistes ni les tables complètes (D : droits du rôle artiste).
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
      id: evenements.id,
      nom: evenements.nom,
      date: evenements.date,
      statut: evenements.statut,
    })
    .from(evenementsArtistes)
    .innerJoin(evenements, eq(evenementsArtistes.evenementId, evenements.id))
    .where(eq(evenementsArtistes.artisteId, utilisateur.artisteId))
    .orderBy(desc(evenements.date));

  return NextResponse.json(liste);
}
