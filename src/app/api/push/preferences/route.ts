import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { preferencesNotifications } from "@/db/schema-metier";
import { obtenirSession } from "@/lib/autorisation";
import { validerCorps } from "@/lib/validation";

const preferencesSchema = z.object({
  financier: z.boolean(),
  billetterie: z.boolean(),
  // Canal de remise (choix D1 du 27/12/2026) : "temps_reel" envoie un push
  // immédiatement, "resume_quotidien" se contente du centre in-app et d'un
  // résumé par email une fois par jour (voir
  // src/scripts/envoyer-resume-notifications.ts).
  mode: z.enum(["temps_reel", "resume_quotidien"]),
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

  // Pas de ligne = préférences par défaut (choix D5 : activées, temps réel).
  return NextResponse.json(
    ligne ?? { financier: true, billetterie: true, mode: "temps_reel" },
  );
}

export async function PUT(request: NextRequest) {
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const validation = validerCorps(preferencesSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const { financier, billetterie, mode } = validation.donnees;

  await db
    .insert(preferencesNotifications)
    .values({ utilisateurId: session.userId, financier, billetterie, mode })
    .onConflictDoUpdate({
      target: preferencesNotifications.utilisateurId,
      set: { financier, billetterie, mode },
    });

  return NextResponse.json({ ok: true });
}
