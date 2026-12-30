import { desc, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  chatterMentions,
  chatterMessages,
  utilisateurs,
} from "@/db/schema-metier";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";

// Boîte de réception des mentions (centre de notifications in-app, choix
// D-CHAT2) : les 50 plus récentes, lues et non lues, de l'utilisateur
// connecté.
export async function GET(request: NextRequest) {
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const refus = verifierDroit(request, "chatterMentions", "lecture");
  if (refus) return refus;

  let mentions: Array<{
    id: string;
    luLe: Date | null;
    createdAt: Date;
    messageId: string;
    entiteType: string;
    entiteId: string;
    corps: string;
    auteurNom: string;
  }>;
  try {
    mentions = await db
      .select({
        id: chatterMentions.id,
        luLe: chatterMentions.luLe,
        createdAt: chatterMentions.createdAt,
        messageId: chatterMessages.id,
        entiteType: chatterMessages.entiteType,
        entiteId: chatterMessages.entiteId,
        corps: chatterMessages.corps,
        auteurNom: utilisateurs.nom,
      })
      .from(chatterMentions)
      .innerJoin(
        chatterMessages,
        eq(chatterMessages.id, chatterMentions.messageId),
      )
      .innerJoin(utilisateurs, eq(utilisateurs.id, chatterMessages.auteurId))
      .where(eq(chatterMentions.utilisateurId, session.userId))
      .orderBy(desc(chatterMentions.createdAt))
      .limit(50);
  } catch {
    return NextResponse.json(
      { error: "Erreur lors de la lecture des mentions" },
      { status: 500 },
    );
  }

  return NextResponse.json(mentions);
}
