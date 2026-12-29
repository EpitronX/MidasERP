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

  try {
    await db
      .update(chatterMentions)
      .set({ luLe: new Date() })
      .where(
        and(
          eq(chatterMentions.id, id),
          eq(chatterMentions.utilisateurId, session.userId),
        ),
      );
  } catch {
    return NextResponse.json(
      { error: "Erreur lors du marquage lu" },
      { status: 500 },
    );
  }

  return new NextResponse(null, { status: 204 });
}
