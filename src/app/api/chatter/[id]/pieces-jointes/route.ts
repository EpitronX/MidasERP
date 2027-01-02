import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { chatterMessages, chatterPiecesJointes } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { tableDroitPour, type ChatterEntiteType } from "@/lib/chatter";
import {
  DOSSIER_CHATTER,
  EXTENSIONS_PAR_MIME,
  TAILLE_MAX_OCTETS,
} from "@/lib/chatter-stockage";

// Pièce jointe ajoutée après coup à un message déjà créé (POST /api/chatter) :
// un message peut en recevoir 0 à plusieurs, contrairement à la GED où
// upload et création sont une seule étape (voir src/app/api/documents/route.ts).
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  const [message] = await db
    .select()
    .from(chatterMessages)
    .where(eq(chatterMessages.id, id))
    .limit(1);
  if (!message) {
    return NextResponse.json({ error: "Message introuvable" }, { status: 404 });
  }

  const refus = verifierDroit(
    request,
    tableDroitPour(message.entiteType as ChatterEntiteType),
    "ecriture",
  );
  if (refus) return refus;

  const formulaire = await request.formData();
  const fichier = formulaire.get("fichier");
  if (!(fichier instanceof File)) {
    return NextResponse.json({ error: "Aucun fichier reçu" }, { status: 400 });
  }

  const extension = EXTENSIONS_PAR_MIME[fichier.type];
  if (!extension) {
    return NextResponse.json(
      { error: "Format non supporté (pdf, jpeg ou png uniquement)" },
      { status: 400 },
    );
  }

  if (fichier.size > TAILLE_MAX_OCTETS) {
    return NextResponse.json(
      {
        error: `Fichier trop volumineux (${TAILLE_MAX_OCTETS / (1024 * 1024)} Mo maximum)`,
      },
      { status: 400 },
    );
  }

  const nomFichier = `${randomUUID()}.${extension}`;
  await mkdir(DOSSIER_CHATTER, { recursive: true });
  await writeFile(
    path.join(/*turbopackIgnore: true*/ DOSSIER_CHATTER, nomFichier),
    Buffer.from(await fichier.arrayBuffer()),
  );

  const [cree] = await db
    .insert(chatterPiecesJointes)
    .values({
      messageId: id,
      nomOriginal: fichier.name,
      cheminFichier: nomFichier,
      typeMime: fichier.type,
      tailleOctets: fichier.size,
    })
    .returning({
      id: chatterPiecesJointes.id,
      nomOriginal: chatterPiecesJointes.nomOriginal,
      tailleOctets: chatterPiecesJointes.tailleOctets,
    });

  return NextResponse.json(cree, { status: 201 });
}
