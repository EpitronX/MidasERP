import { NextRequest, NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  contributeursCommunaute,
  forumFilsCommunaute,
  forumMessagesCommunaute,
} from "@/db/schema";
import { obtenirSessionCommunaute } from "@/lib/communaute-auth";
import { contenuVisibleMessage } from "@/lib/forum-communaute";

// Fil + ses messages. Public : le contenu d'un message masqué n'est rendu
// qu'à un modérateur (voir contenuVisibleMessage).
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  const [fil] = await db
    .select()
    .from(forumFilsCommunaute)
    .where(eq(forumFilsCommunaute.id, id))
    .limit(1);
  if (!fil) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const session = obtenirSessionCommunaute(request);
  const estModerateur = session?.role === "moderateur";

  const messages = await db
    .select({
      id: forumMessagesCommunaute.id,
      filId: forumMessagesCommunaute.filId,
      contributeurId: forumMessagesCommunaute.contributeurId,
      contenu: forumMessagesCommunaute.contenu,
      masque: forumMessagesCommunaute.masque,
      masqueMotif: forumMessagesCommunaute.masqueMotif,
      createdAt: forumMessagesCommunaute.createdAt,
      auteurNomAffiche: contributeursCommunaute.nomAffiche,
    })
    .from(forumMessagesCommunaute)
    .innerJoin(
      contributeursCommunaute,
      eq(forumMessagesCommunaute.contributeurId, contributeursCommunaute.id),
    )
    .where(eq(forumMessagesCommunaute.filId, id))
    .orderBy(asc(forumMessagesCommunaute.createdAt));

  return NextResponse.json({
    fil,
    messages: messages.map((message) => ({
      ...message,
      contenu: contenuVisibleMessage(message, estModerateur),
    })),
  });
}
