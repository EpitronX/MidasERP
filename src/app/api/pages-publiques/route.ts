import { NextRequest, NextResponse } from "next/server";
import { count, desc } from "drizzle-orm";
import { db } from "@/db";
import { pagesPubliques } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { pagePubliqueSchema, validerCorps } from "@/lib/validation";
import { evaluerPlafondPages, evaluerPlafondPhotos } from "@/lib/pages-publiques-quota";
import { urlPhotoValide } from "@/lib/texte-riche";
import { calculerExpiration } from "@/lib/expiration-pages";

// Plafonds du palier du client, injectés au conteneur à l'installation.
// Absents = Pro/Custom (pages illimitées) ; 1 photo incluse par défaut
// même sans configuration (palier gratuit).
function plafondPages(): number | null {
  const valeur = process.env.PLAFOND_PAGES_PUBLIQUES;
  return valeur ? Number(valeur) : null;
}
function maxPhotosParPage(): number {
  const valeur = process.env.PAGES_PUBLIQUES_MAX_PHOTOS;
  return valeur ? Number(valeur) : 1;
}
// Durée de validité d'une page avant expiration (palier gratuit
// uniquement) ; absent = jamais d'expiration (paliers payants).
function joursValiditePages(): number | null {
  const valeur = process.env.PAGES_PUBLIQUES_EXPIRATION_JOURS;
  return valeur ? Number(valeur) : null;
}

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "pagesPubliques", "lecture");
  if (refus) return refus;

  const liste = await db
    .select()
    .from(pagesPubliques)
    .orderBy(desc(pagesPubliques.createdAt));
  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "pagesPubliques", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(pagePubliqueSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const photoUrls = validation.donnees.photoUrls ?? [];
  if (photoUrls.some((url) => !urlPhotoValide(url))) {
    return NextResponse.json({ error: "URL de photo invalide" }, { status: 400 });
  }

  const decisionPhotos = evaluerPlafondPhotos(maxPhotosParPage(), photoUrls.length);
  if (!decisionPhotos.autorise) {
    return NextResponse.json(
      { error: decisionPhotos.message, raison: decisionPhotos.raison },
      { status: 409 },
    );
  }

  const [{ valeur: nombreActuel }] = await db
    .select({ valeur: count() })
    .from(pagesPubliques);
  const decisionPages = evaluerPlafondPages(plafondPages(), nombreActuel);
  if (!decisionPages.autorise) {
    return NextResponse.json(
      { error: decisionPages.message, raison: decisionPages.raison },
      { status: 409 },
    );
  }

  const [cree] = await db
    .insert(pagesPubliques)
    .values({
      titre: validation.donnees.titre,
      date: validation.donnees.date || null,
      contenu: validation.donnees.contenu,
      photoUrls: photoUrls.length > 0 ? photoUrls.join("\n") : null,
      publie: validation.donnees.publie ?? true,
      expireLe: calculerExpiration(joursValiditePages()),
    })
    .returning();

  return NextResponse.json(cree, { status: 201 });
}
