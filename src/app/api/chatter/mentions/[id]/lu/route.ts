import { and, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { chatterMentions } from "@/db/schema-metier";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const refus = verifierDroit(request, "chatterMentions", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  try {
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
  } catch {
    return NextResponse.json(
      { error: "Erreur lors du marquage lu" },
      { status: 500 },
    );
  }

  return new NextResponse(null, { status: 204 });
}
