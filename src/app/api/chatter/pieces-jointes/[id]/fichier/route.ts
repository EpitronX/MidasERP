import path from "path";
import { readFile } from "fs/promises";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { chatterMessages, chatterPiecesJointes } from "@/db/schema-metier";
import { estAutorise, obtenirSession, type Role } from "@/lib/autorisation";
import { tableDroitPour, type ChatterEntiteType } from "@/lib/chatter";
import { DOSSIER_CHATTER } from "@/lib/chatter-stockage";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const { id } = await params;

  const [piece] = await db
    .select({
      id: chatterPiecesJointes.id,
      nomOriginal: chatterPiecesJointes.nomOriginal,
      cheminFichier: chatterPiecesJointes.cheminFichier,
      typeMime: chatterPiecesJointes.typeMime,
      entiteType: chatterMessages.entiteType,
    })
    .from(chatterPiecesJointes)
    .innerJoin(
      chatterMessages,
      eq(chatterMessages.id, chatterPiecesJointes.messageId),
    )
    .where(eq(chatterPiecesJointes.id, id))
    .limit(1);

  if (!piece) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const tableRequise = tableDroitPour(piece.entiteType as ChatterEntiteType);
  if (!estAutorise(session.role as Role, tableRequise, "lecture")) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
  }

  const contenu = await readFile(path.join(DOSSIER_CHATTER, piece.cheminFichier));

  return new NextResponse(new Uint8Array(contenu), {
    headers: {
      "Content-Type": piece.typeMime,
      "Content-Disposition": `attachment; filename="${encodeURIComponent(piece.nomOriginal)}"`,
    },
  });
}
