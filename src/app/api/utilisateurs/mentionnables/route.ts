import { NextRequest, NextResponse } from "next/server";
import { and, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { utilisateurs } from "@/db/schema-metier";
import { obtenirSession } from "@/lib/autorisation";

// Liste minimale (id + nom) pour l'autocomplétion @mention du chatter :
// volontairement hors de la matrice de droits "utilisateurs" (réservée à
// l'administrateur, données sensibles), ouverte à tout rôle authentifié
// puisqu'elle n'expose ni e-mail ni rôle, seulement de quoi mentionner un
// collègue actif.
export async function GET(request: NextRequest) {
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const liste = await db
    .select({ id: utilisateurs.id, nom: utilisateurs.nom })
    .from(utilisateurs)
    .where(and(eq(utilisateurs.actif, true), ne(utilisateurs.role, "editeur")));

  return NextResponse.json(liste);
}
