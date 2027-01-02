import path from "path";
import { mkdir, readFile, writeFile } from "fs/promises";
import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { documents, tamponsOrganisation } from "@/db/schema-metier";
import { verifierDroit, obtenirSession } from "@/lib/autorisation";
import { DOSSIER_DOCUMENTS, DOSSIER_TAMPONS } from "@/lib/documents-stockage";
import { gedActive } from "@/lib/ged-activation";
import { apposerTampon } from "@/lib/tampon-pdf";

const MESSAGE_NON_ACTIVE =
  "La GED (gestion électronique de documents) est réservée aux paliers Pro et Custom.";

// Tampon & signature en 1 clic : appose le cachet et/ou la signature de
// l'organisation sur un PDF existant et enregistre le résultat comme un
// nouveau document (jamais de modification du fichier d'origine, voir
// documents.documentOrigineId et le commentaire sur tamponsOrganisation
// dans src/db/schema-metier.ts).
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "documents", "ecriture");
  if (refus) return refus;
  if (!(await gedActive())) {
    return NextResponse.json(
      { error: MESSAGE_NON_ACTIVE, raison: "module_non_active" },
      { status: 403 },
    );
  }
  const session = obtenirSession(request);

  const { id } = await params;
  const [document] = await db
    .select()
    .from(documents)
    .where(eq(documents.id, id))
    .limit(1);

  if (!document || document.retireLe) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }
  if (document.typeMime !== "application/pdf") {
    return NextResponse.json(
      { error: "Le tampon ne s'applique qu'à un document PDF" },
      { status: 400 },
    );
  }

  const [tampon] = await db.select().from(tamponsOrganisation).limit(1);
  if (!tampon?.cachetCheminFichier && !tampon?.signatureCheminFichier) {
    return NextResponse.json(
      {
        error:
          "Aucun cachet ni signature configuré (voir /parametres-tampon).",
      },
      { status: 409 },
    );
  }

  const pdfOriginal = await readFile(
    path.join(DOSSIER_DOCUMENTS, document.cheminFichier),
  );
  const cachetPng = tampon.cachetCheminFichier
    ? await readFile(path.join(DOSSIER_TAMPONS, tampon.cachetCheminFichier))
    : null;
  const signaturePng = tampon.signatureCheminFichier
    ? await readFile(path.join(DOSSIER_TAMPONS, tampon.signatureCheminFichier))
    : null;

  const pdfTamponne = await apposerTampon(pdfOriginal, { cachetPng, signaturePng });

  const nomFichier = `${randomUUID()}.pdf`;
  await mkdir(DOSSIER_DOCUMENTS, { recursive: true });
  await writeFile(path.join(DOSSIER_DOCUMENTS, nomFichier), pdfTamponne);

  const [creee] = await db
    .insert(documents)
    .values({
      nom: `${document.nom} (tamponné)`,
      nomOriginal: document.nomOriginal,
      typeDocument: document.typeDocument,
      evenementId: document.evenementId,
      artisteId: document.artisteId,
      dateDocument: document.dateDocument,
      description: document.description,
      cheminFichier: nomFichier,
      typeMime: "application/pdf",
      tailleOctets: pdfTamponne.length,
      creeParId: session?.userId ?? null,
      tamponneLe: new Date(),
      tamponneParId: session?.userId ?? null,
      documentOrigineId: document.id,
    })
    .returning();

  return NextResponse.json(creee, { status: 201 });
}
