import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { preferencesNotifications } from "@/db/schema-metier";
import { obtenirSession } from "@/lib/autorisation";
import { lireCorps, preferencesNotificationsSchema, validerCorps } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const [ligne] = await db
    .select()
    .from(preferencesNotifications)
    .where(eq(preferencesNotifications.utilisateurId, session.userId));

  // Pas de ligne = préférences par défaut (choix D5 : activées, temps réel).
  return NextResponse.json(
    ligne ?? { financier: true, billetterie: true, modeLivraison: "temps_reel" },
  );
}

export async function PUT(request: NextRequest) {
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }

  const validation = validerCorps(preferencesNotificationsSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const { financier, billetterie, modeLivraison } = validation.donnees;

  await db
    .insert(preferencesNotifications)
    .values({
      utilisateurId: session.userId,
      financier,
      billetterie,
      modeLivraison: modeLivraison ?? "temps_reel",
    })
    .onConflictDoUpdate({
      target: preferencesNotifications.utilisateurId,
      set: { financier, billetterie, modeLivraison: modeLivraison ?? "temps_reel" },
    });

  return NextResponse.json({ ok: true });
}
