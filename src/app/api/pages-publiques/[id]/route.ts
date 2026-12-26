import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { pagesPubliques } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { pagePubliqueSchema, validerCorps } from "@/lib/validation";
import { evaluerPlafondPhotos } from "@/lib/pages-publiques-quota";
import { urlPhotoValide } from "@/lib/texte-riche";
import { supprimerParId } from "@/lib/api";

function maxPhotosParPage(): number {
  const valeur = process.env.PAGES_PUBLIQUES_MAX_PHOTOS;
  return valeur ? Number(valeur) : 1;
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "pagesPubliques", "ecriture");
  if (refus) return refus;

  const { id } = await params;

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

  const [mis_a_jour] = await db
    .update(pagesPubliques)
    .set({
      titre: validation.donnees.titre,
      date: validation.donnees.date || null,
      contenu: validation.donnees.contenu,
      photoUrls: photoUrls.length > 0 ? photoUrls.join("\n") : null,
      publie: validation.donnees.publie ?? true,
    })
    .where(eq(pagesPubliques.id, id))
    .returning();

  if (!mis_a_jour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(mis_a_jour);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return supprimerParId(request, "pagesPubliques", pagesPubliques, id);
}
