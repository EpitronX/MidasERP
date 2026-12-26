import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { forumFilsCommunaute, forumMessagesCommunaute } from "@/db/schema";
import {
  obtenirSessionCommunaute,
  verifierSessionCommunaute,
} from "@/lib/communaute-auth";
import { messageFilCommunauteSchema, validerCorps } from "@/lib/validation";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierSessionCommunaute(request);
  if (refus) return refus;
  const session = obtenirSessionCommunaute(request)!;
  const { id } = await params;

  const [fil] = await db
    .select({ id: forumFilsCommunaute.id })
    .from(forumFilsCommunaute)
    .where(eq(forumFilsCommunaute.id, id))
    .limit(1);
  if (!fil) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const validation = validerCorps(
    messageFilCommunauteSchema,
    await request.json(),
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [message] = await db
    .insert(forumMessagesCommunaute)
    .values({
      filId: id,
      contributeurId: session.contributeurId,
      contenu: validation.donnees.contenu,
    })
    .returning();

  await db
    .update(forumFilsCommunaute)
    .set({ dernierMessageLe: new Date() })
    .where(eq(forumFilsCommunaute.id, id));

  return NextResponse.json(message, { status: 201 });
}
