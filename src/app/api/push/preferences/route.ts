import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { preferencesNotifications } from "@/db/schema-metier";
import { obtenirSession } from "@/lib/autorisation";
import { lireCorps, validerCorps } from "@/lib/validation";

const preferencesSchema = z.object({
  financier: z.boolean(),
  billetterie: z.boolean(),
});

export async function GET(request: NextRequest) {
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const [ligne] = await db
    .select()
    .from(preferencesNotifications)
    .where(eq(preferencesNotifications.utilisateurId, session.userId));

  // Pas de ligne = préférences par défaut (choix D5 : activées).
  return NextResponse.json(
    ligne ?? { financier: true, billetterie: true },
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

  const validation = validerCorps(preferencesSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const { financier, billetterie } = validation.donnees;

  await db
    .insert(preferencesNotifications)
    .values({ utilisateurId: session.userId, financier, billetterie })
    .onConflictDoUpdate({
      target: preferencesNotifications.utilisateurId,
      set: { financier, billetterie },
    });

  return NextResponse.json({ ok: true });
}
