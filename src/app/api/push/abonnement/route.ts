import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { abonnementsPush } from "@/db/schema-metier";
import { obtenirSession } from "@/lib/autorisation";
import { lireCorps, validerCorps } from "@/lib/validation";

const abonnementSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
});

export async function POST(request: NextRequest) {
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json(
      { error: lecture.erreur },
      { status: lecture.statut },
    );
  }

  const validation = validerCorps(abonnementSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const { endpoint, keys } = validation.donnees;

  const existant = await db
    .select({ utilisateurId: abonnementsPush.utilisateurId })
    .from(abonnementsPush)
    .where(eq(abonnementsPush.endpoint, endpoint))
    .limit(1);

  if (existant[0]) {
    if (existant[0].utilisateurId !== session.userId) {
      return NextResponse.json(
        { error: "Cet endpoint est déjà associé à un autre utilisateur" },
        { status: 403 },
      );
    }

    await db
      .update(abonnementsPush)
      .set({
        cleP256dh: keys.p256dh,
        cleAuth: keys.auth,
      })
      .where(
        and(
          eq(abonnementsPush.endpoint, endpoint),
          eq(abonnementsPush.utilisateurId, session.userId),
        ),
      );

    return NextResponse.json({ ok: true }, { status: 201 });
  }

  await db.insert(abonnementsPush).values({
    utilisateurId: session.userId,
    endpoint,
    cleP256dh: keys.p256dh,
    cleAuth: keys.auth,
  });

  return NextResponse.json({ ok: true }, { status: 201 });
}

export async function DELETE(request: NextRequest) {
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json(
      { error: lecture.erreur },
      { status: lecture.statut },
    );
  }

  const validation = validerCorps(
    z.object({ endpoint: z.string().url() }),
    lecture.corps,
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  await db
    .delete(abonnementsPush)
    .where(
      and(
        eq(abonnementsPush.endpoint, validation.donnees.endpoint),
        eq(abonnementsPush.utilisateurId, session.userId),
      ),
    );

  return NextResponse.json({ ok: true });
}
