import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { preferencesAffichage } from "@/db/schema-metier";
import { obtenirSession } from "@/lib/autorisation";
import { preferencesAffichageSchema, validerCorps } from "@/lib/validation";

// Libre-service, ouvert à tout utilisateur connecté (même logique que
// /api/push/preferences) : l'accessibilité d'affichage n'a pas de raison
// d'être restreinte par rôle.
export async function GET(request: NextRequest) {
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const [ligne] = await db
    .select()
    .from(preferencesAffichage)
    .where(eq(preferencesAffichage.utilisateurId, session.userId));

  return NextResponse.json(
    ligne ?? { policeDyslexie: false, paletteDaltonisme: false },
  );
}

export async function PUT(request: NextRequest) {
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const validation = validerCorps(preferencesAffichageSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const policeDyslexie = validation.donnees.policeDyslexie ?? false;
  const paletteDaltonisme = validation.donnees.paletteDaltonisme ?? false;

  await db
    .insert(preferencesAffichage)
    .values({ utilisateurId: session.userId, policeDyslexie, paletteDaltonisme })
    .onConflictDoUpdate({
      target: preferencesAffichage.utilisateurId,
      set: { policeDyslexie, paletteDaltonisme },
    });

  return NextResponse.json({ ok: true });
}
