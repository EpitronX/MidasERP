import { NextRequest, NextResponse } from "next/server";
import { lireObjet } from "@/lib/stockage-s3";

// Sert les photos de pages publiques depuis le seau S3/MinIO "public",
// sous la même URL /uploads/<fichier> qu'avant (quand ces photos étaient
// un dossier statique de public/) : nécessaire pour que plusieurs
// répliques de l'app partagent les mêmes fichiers, au lieu d'un volume
// Docker local à une seule instance. Route déjà listée dans
// CHEMINS_PUBLICS (src/proxy.ts), accessible sans session.
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ chemin: string[] }> },
) {
  const { chemin } = await params;
  const nomFichier = chemin.join("/");

  // Un seul segment attendu (nom de fichier généré par l'upload) : refuse
  // toute tentative de traversée de chemin vers d'autres clés du seau.
  if (chemin.length !== 1 || !/^[a-zA-Z0-9-]+\.[a-z]+$/.test(nomFichier)) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const objet = await lireObjet("public", nomFichier);
  if (!objet) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(objet.contenu), {
    headers: {
      "Content-Type": objet.typeMime,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
