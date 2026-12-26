import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import {
  forumMessagesCommunaute,
  forumMessagesCommunauteSignalements,
} from "@/db/schema";
import { signalementCommunauteSchema, validerCorps } from "@/lib/validation";

// Même logique que le signalement d'une contribution : aucun compte requis.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  const [message] = await db
    .select({ id: forumMessagesCommunaute.id })
    .from(forumMessagesCommunaute)
    .where(eq(forumMessagesCommunaute.id, id))
    .limit(1);
  if (!message) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const validation = validerCorps(
    signalementCommunauteSchema,
    await request.json(),
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [cree] = await db
    .insert(forumMessagesCommunauteSignalements)
    .values({
      messageId: id,
      motif: validation.donnees.motif,
      description: validation.donnees.description || null,
      signaleParEmail: validation.donnees.signaleParEmail || null,
    })
    .returning();

  return NextResponse.json(cree, { status: 201 });
}
