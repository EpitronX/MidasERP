import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  chatterMentions,
  chatterMessages,
  chatterPiecesJointes,
  utilisateurs,
} from "@/db/schema-metier";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import {
  estEntiteChatterValide,
  extraireIdsMentionnes,
  tableDroitPour,
  type ChatterEntiteType,
} from "@/lib/chatter";
import { CHATTER_TABLES } from "@/lib/chatter-tables";
import { chatterMessageSchema, lireCorps, validerCorps } from "@/lib/validation";
import { notifierMention } from "@/lib/push";

// Fil d'un enregistrement (contact, adhérent, artiste, événement ou
// paiement) : la lecture suit le droit de lecture déjà accordé sur la
// table de la fiche elle-même (src/lib/chatter.ts), pas de matrice séparée.
export async function GET(request: NextRequest) {
  const { entiteType, entiteId, refus } = lireEtVerifierEntite(request, "lecture");
  if (refus) return refus;

  const messages = await db
    .select({
      id: chatterMessages.id,
      corps: chatterMessages.corps,
      createdAt: chatterMessages.createdAt,
      auteurId: chatterMessages.auteurId,
      auteurNom: utilisateurs.nom,
    })
    .from(chatterMessages)
    .innerJoin(utilisateurs, eq(utilisateurs.id, chatterMessages.auteurId))
    .where(
      and(
        eq(chatterMessages.entiteType, entiteType),
        eq(chatterMessages.entiteId, entiteId),
      ),
    )
    .orderBy(asc(chatterMessages.createdAt));

  const idsMessages = messages.map((m) => m.id);
  const piecesJointes = idsMessages.length
    ? await db
        .select()
        .from(chatterPiecesJointes)
        .where(inArray(chatterPiecesJointes.messageId, idsMessages))
    : [];

  return NextResponse.json(
    messages.map((message) => ({
      ...message,
      piecesJointes: piecesJointes
        .filter((p) => p.messageId === message.id)
        .map((p) => ({
          id: p.id,
          nomOriginal: p.nomOriginal,
          tailleOctets: p.tailleOctets,
        })),
    })),
  );
}

export async function POST(request: NextRequest) {
  const { entiteType, entiteId, refus } = lireEtVerifierEntite(request, "ecriture");
  if (refus) return refus;

  const session = obtenirSession(request)!;

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }

  const validation = validerCorps(chatterMessageSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const table = CHATTER_TABLES[entiteType];
  const [existe] = await db
    .select({ id: table.id })
    .from(table)
    .where(eq(table.id, entiteId))
    .limit(1);
  if (!existe) {
    return NextResponse.json({ error: "Fiche introuvable" }, { status: 404 });
  }

  const [cree] = await db
    .insert(chatterMessages)
    .values({
      entiteType,
      entiteId,
      auteurId: session.userId,
      corps: validation.donnees.corps,
    })
    .returning();

  const idsMentionnes = extraireIdsMentionnes(validation.donnees.corps);
  if (idsMentionnes.length) {
    const utilisateursValides = await db
      .select({ id: utilisateurs.id, nom: utilisateurs.nom })
      .from(utilisateurs)
      .where(inArray(utilisateurs.id, idsMentionnes));

    if (utilisateursValides.length) {
      await db.insert(chatterMentions).values(
        utilisateursValides.map((u) => ({
          messageId: cree.id,
          utilisateurId: u.id,
        })),
      );

      await Promise.all(
        utilisateursValides
          .filter((u) => u.id !== session.userId)
          .map((u) =>
            notifierMention(u.id, {
              titre: "Vous avez été mentionné·e",
              corps: validation.donnees.corps.slice(0, 200),
              url: "/notifications",
            }),
          ),
      );
    }
  }

  return NextResponse.json(cree, { status: 201 });
}

function lireEtVerifierEntite(
  request: NextRequest,
  droit: "lecture" | "ecriture",
):
  | { entiteType: ChatterEntiteType; entiteId: string; refus: null }
  | { entiteType: undefined; entiteId: undefined; refus: NextResponse } {
  const { searchParams } = new URL(request.url);
  const entiteTypeBrut = searchParams.get("entiteType");
  const entiteId = searchParams.get("entiteId");

  if (!entiteTypeBrut || !entiteId || !estEntiteChatterValide(entiteTypeBrut)) {
    return {
      entiteType: undefined,
      entiteId: undefined,
      refus: NextResponse.json(
        { error: "entiteType ou entiteId invalide" },
        { status: 400 },
      ),
    };
  }

  const refus = verifierDroit(request, tableDroitPour(entiteTypeBrut), droit);
  if (refus) {
    return { entiteType: undefined, entiteId: undefined, refus };
  }

  return { entiteType: entiteTypeBrut, entiteId, refus: null };
}
