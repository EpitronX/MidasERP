import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { chatterMentions } from "@/db/schema-metier";
import { obtenirSession } from "@/lib/autorisation";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const { id } = await params;

  const [mise_a_jour] = await db
    .update(chatterMentions)
    .set({ luLe: new Date() })
    .where(
      and(
        eq(chatterMentions.id, id),
        eq(chatterMentions.utilisateurId, session.userId),
      ),
    )
    .returning();

  if (!mise_a_jour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(mise_a_jour);
}
