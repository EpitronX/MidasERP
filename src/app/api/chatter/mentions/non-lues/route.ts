import { NextRequest, NextResponse } from "next/server";
import { and, count, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { chatterMentions } from "@/db/schema-metier";
import { obtenirSession } from "@/lib/autorisation";

// Compteur seul (badge de la barre de navigation) : évite de renvoyer la
// liste complète juste pour afficher un nombre.
export async function GET(request: NextRequest) {
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const [{ valeur }] = await db
    .select({ valeur: count() })
    .from(chatterMentions)
    .where(
      and(
        eq(chatterMentions.utilisateurId, session.userId),
        isNull(chatterMentions.luLe),
      ),
    );

  return NextResponse.json({ nombre: valeur });
}
