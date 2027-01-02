import path from "path";
import { readFile } from "fs/promises";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { tamponsOrganisation } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { DOSSIER_TAMPONS } from "@/lib/documents-stockage";

// Sert l'image du cachet ou de la signature de l'organisation, pour
// prévisualisation sur l'écran de réglage et pour l'apposition (voir
// src/lib/tampon-pdf.ts). Jamais exposé sans authentification.
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ type: string }> },
) {
  const refus = verifierDroit(request, "tamponsOrganisation", "lecture");
  if (refus) return refus;

  const { type } = await params;
  if (type !== "cachet" && type !== "signature") {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const [ligne] = await db.select().from(tamponsOrganisation).limit(1);
  const chemin =
    type === "cachet" ? ligne?.cachetCheminFichier : ligne?.signatureCheminFichier;
  if (!chemin) {
    return NextResponse.json({ error: "Non configuré" }, { status: 404 });
  }

  const contenu = await readFile(path.join(DOSSIER_TAMPONS, chemin));
  return new NextResponse(new Uint8Array(contenu), {
    headers: { "Content-Type": "image/png" },
  });
}
