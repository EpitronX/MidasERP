import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { abonnementsPush } from "@/db/schema-metier";
import { obtenirSession } from "@/lib/autorisation";
import { validerCorps } from "@/lib/validation";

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

  const validation = validerCorps(abonnementSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const { endpoint, keys } = validation.donnees;

  await db
    .insert(abonnementsPush)
    .values({
      utilisateurId: session.userId,
      endpoint,
      cleP256dh: keys.p256dh,
      cleAuth: keys.auth,
    })
    .onConflictDoUpdate({
      target: abonnementsPush.endpoint,
      set: {
        utilisateurId: session.userId,
        cleP256dh: keys.p256dh,
        cleAuth: keys.auth,
      },
    });

  return NextResponse.json({ ok: true }, { status: 201 });
}

export async function DELETE(request: NextRequest) {
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const validation = validerCorps(
    z.object({ endpoint: z.string().url() }),
    await request.json(),
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  await db
    .delete(abonnementsPush)
    .where(eq(abonnementsPush.endpoint, validation.donnees.endpoint));

  return NextResponse.json({ ok: true });
}
