import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { and, count, desc, eq, ilike, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import { documents } from "@/db/schema-metier";
import { verifierDroit, obtenirSession } from "@/lib/autorisation";
import { documentMetaSchema, validerCorps } from "@/lib/validation";
import {
  DOSSIER_DOCUMENTS,
  EXTENSIONS_PAR_MIME,
  plafondNombreDocuments,
  tailleMaxOctets,
} from "@/lib/documents-stockage";
import { gedActive } from "@/lib/ged-activation";

const MESSAGE_NON_ACTIVE =
  "La GED (gestion électronique de documents) est réservée aux paliers Pro et Custom.";

// Liste filtrable (type, événement, artiste, recherche texte sur le nom et
// la description) : pas d'arborescence de dossiers, le classement passe par
// ces colonnes structurées. Les documents retirés (retireLe) n'apparaissent
// jamais ici.
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "documents", "lecture");
  if (refus) return refus;
  if (!(await gedActive())) {
    return NextResponse.json(
      { error: MESSAGE_NON_ACTIVE, raison: "module_non_active" },
      { status: 403 },
    );
  }

  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type");
  const evenementId = searchParams.get("evenementId");
  const artisteId = searchParams.get("artisteId");
  const q = searchParams.get("q");

  const conditions = [isNull(documents.retireLe)];
  if (type) {
    conditions.push(
      eq(
        documents.typeDocument,
        type as (typeof documents.typeDocument.enumValues)[number],
      ),
    );
  }
  if (evenementId) conditions.push(eq(documents.evenementId, evenementId));
  if (artisteId) conditions.push(eq(documents.artisteId, artisteId));
  if (q) {
    conditions.push(
      or(ilike(documents.nom, `%${q}%`), ilike(documents.description, `%${q}%`))!,
    );
  }

  const liste = await db
    .select()
    .from(documents)
    .where(and(...conditions))
    .orderBy(desc(documents.dateDocument), desc(documents.createdAt));

  return NextResponse.json(liste);
}

// Upload + création en une seule requête multipart (fichier + métadonnées) :
// contrairement aux photos de pages publiques, un document n'a pas de sens
// sans sa classification (type, événement, date), donc pas d'étape
// intermédiaire où un fichier existerait sans ligne `documents`.
export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "documents", "ecriture");
  if (refus) return refus;
  if (!(await gedActive())) {
    return NextResponse.json(
      { error: MESSAGE_NON_ACTIVE, raison: "module_non_active" },
      { status: 403 },
    );
  }
  const session = obtenirSession(request);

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

  const maxOctets = tailleMaxOctets();
  if (fichier.size > maxOctets) {
    return NextResponse.json(
      { error: `Fichier trop volumineux (${maxOctets / (1024 * 1024)} Mo maximum)` },
      { status: 400 },
    );
  }

  const validation = validerCorps(documentMetaSchema, {
    nom: formulaire.get("nom"),
    typeDocument: formulaire.get("typeDocument"),
    evenementId: formulaire.get("evenementId") || undefined,
    artisteId: formulaire.get("artisteId") || undefined,
    dateDocument: formulaire.get("dateDocument") || undefined,
    description: formulaire.get("description") || undefined,
  });
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const plafond = plafondNombreDocuments();
  if (plafond !== null) {
    const [{ valeur: nombreActuel }] = await db
      .select({ valeur: count() })
      .from(documents)
      .where(isNull(documents.retireLe));
    if (nombreActuel >= plafond) {
      return NextResponse.json(
        {
          error:
            "Nombre de documents maximum atteint pour votre palier. Passez à un palier supérieur pour en ajouter.",
          raison: "plafond_atteint",
        },
        { status: 409 },
      );
    }
  }

  const nomFichier = `${randomUUID()}.${extension}`;
  await mkdir(DOSSIER_DOCUMENTS, { recursive: true });
  await writeFile(
    path.join(DOSSIER_DOCUMENTS, nomFichier),
    Buffer.from(await fichier.arrayBuffer()),
  );

  const [cree] = await db
    .insert(documents)
    .values({
      nom: validation.donnees.nom,
      nomOriginal: fichier.name,
      typeDocument: validation.donnees.typeDocument,
      evenementId: validation.donnees.evenementId || null,
      artisteId: validation.donnees.artisteId || null,
      dateDocument: validation.donnees.dateDocument || null,
      description: validation.donnees.description || null,
      cheminFichier: nomFichier,
      typeMime: fichier.type,
      tailleOctets: fichier.size,
      creeParId: session?.userId ?? null,
    })
    .returning();

  return NextResponse.json(cree, { status: 201 });
}
