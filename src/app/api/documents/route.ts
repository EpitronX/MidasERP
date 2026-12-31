import { randomUUID } from "node:crypto";
import { and, count, desc, eq, ilike, isNull, or } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { documents } from "@/db/schema-metier";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import {
  EXTENSIONS_PAR_MIME,
  ecrireDocument,
  plafondNombreDocuments,
  supprimerDocument,
  tailleMaxOctets,
} from "@/lib/documents-stockage";
import { estViolationContrainteFk } from "@/lib/erreurs-postgres";
import { gedActive } from "@/lib/ged-activation";
import { enregistrerEchec, estLimite } from "@/lib/limiteur";
import { documentMetaSchema, validerCorps } from "@/lib/validation";

const MESSAGE_NON_ACTIVE =
  "La GED (gestion électronique de documents) est réservée aux paliers Pro et Custom.";

// Marge laissée au-delà de la taille max du fichier pour les métadonnées du
// multipart (boundary + champs texte) : c'est le content-length total de la
// requête qui est comparé, pas l'octet utile du fichier.
const MARGE_MULTIPART_OCTETS = 1024 * 1024;

const TYPES_DOCUMENT = new Set<string>(documents.typeDocument.enumValues);
const uuidSchema = z.string().uuid();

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
    if (!TYPES_DOCUMENT.has(type)) {
      return NextResponse.json(
        { error: "Type de document invalide" },
        { status: 400 },
      );
    }
    conditions.push(
      eq(
        documents.typeDocument,
        type as (typeof documents.typeDocument.enumValues)[number],
      ),
    );
  }
  if (evenementId) {
    if (!uuidSchema.safeParse(evenementId).success) {
      return NextResponse.json(
        { error: "Identifiant d'événement invalide" },
        { status: 400 },
      );
    }
    conditions.push(eq(documents.evenementId, evenementId));
  }
  if (artisteId) {
    if (!uuidSchema.safeParse(artisteId).success) {
      return NextResponse.json(
        { error: "Identifiant d'artiste invalide" },
        { status: 400 },
      );
    }
    conditions.push(eq(documents.artisteId, artisteId));
  }
  if (q) {
    const filtreRecherche = or(
      ilike(documents.nom, `%${q}%`),
      ilike(documents.description, `%${q}%`),
    );
    if (filtreRecherche) conditions.push(filtreRecherche);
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

  const maxOctets = tailleMaxOctets();
  if (!Number.isFinite(maxOctets) || maxOctets <= 0) {
    return NextResponse.json(
      { error: "Configuration de taille maximale invalide" },
      { status: 500 },
    );
  }

  // Rate-limit upload par utilisateur (limiteur Postgres partagé, cf.
  // src/lib/limiteur.ts) : seul un abus répété (corps trop volumineux)
  // alimente le compteur, un envoi conforme ne le déclenche jamais.
  const cleUpload = `documents:upload:${session?.userId ?? "anonyme"}`;
  if (await estLimite(cleUpload)) {
    return NextResponse.json(
      { error: "Trop de tentatives d'upload refusées, réessayez plus tard" },
      { status: 429 },
    );
  }

  // Pré-vérification de content-length AVANT tout buffering du corps
  // multipart en mémoire (request.formData()) : sans cette garde, un corps
  // géant serait intégralement lu avant d'être rejeté. Même précedent que
  // src/app/api/contacts/import/route.ts. Si l'en-tête est absent (chunked),
  // le contrôle fichier.size restera la seule garde.
  const contentLength = request.headers.get("content-length");
  if (
    contentLength &&
    Number(contentLength) > maxOctets + MARGE_MULTIPART_OCTETS
  ) {
    await enregistrerEchec(cleUpload);
    return NextResponse.json(
      {
        error: `Fichier trop volumineux (${maxOctets / (1024 * 1024)} Mo maximum)`,
      },
      { status: 413 },
    );
  }

  let formulaire: FormData;
  try {
    formulaire = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Corps multipart invalide" },
      { status: 400 },
    );
  }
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

  if (fichier.size === 0) {
    return NextResponse.json({ error: "Fichier vide" }, { status: 400 });
  }

  if (fichier.size > maxOctets) {
    await enregistrerEchec(cleUpload);
    return NextResponse.json(
      {
        error: `Fichier trop volumineux (${maxOctets / (1024 * 1024)} Mo maximum)`,
      },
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
  if (plafond !== null && (!Number.isFinite(plafond) || plafond < 0)) {
    return NextResponse.json(
      { error: "Configuration du plafond de documents invalide" },
      { status: 500 },
    );
  }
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
  await ecrireDocument(nomFichier, Buffer.from(await fichier.arrayBuffer()));

  let cree: typeof documents.$inferSelect | undefined;
  try {
    [cree] = await db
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
  } catch (erreur) {
    await supprimerDocument(nomFichier).catch(() => {});
    if (estViolationContrainteFk(erreur)) {
      return NextResponse.json(
        { error: "Événement ou artiste lié introuvable" },
        { status: 400 },
      );
    }
    throw erreur;
  }

  if (!cree) {
    await supprimerDocument(nomFichier).catch(() => {});
    return NextResponse.json(
      { error: "Erreur lors de l'enregistrement du document" },
      { status: 500 },
    );
  }

  return NextResponse.json(cree, { status: 201 });
}
