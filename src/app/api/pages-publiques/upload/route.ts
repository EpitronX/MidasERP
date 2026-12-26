import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { verifierDroit } from "@/lib/autorisation";

const TAILLE_MAX_OCTETS = 5 * 1024 * 1024; // 5 Mo
const EXTENSIONS_PAR_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};
const DOSSIER_UPLOADS = path.join(process.cwd(), "public", "uploads");

// Upload de photo pour une page publique. Le nom de fichier est toujours
// généré côté serveur (jamais celui envoyé par le client) et l'extension
// vient du type MIME validé, jamais du nom de fichier d'origine : exclut
// tout risque de traversée de chemin ou d'exécution de script uploadé.
export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "pagesPubliques", "ecriture");
  if (refus) return refus;

  const formulaire = await request.formData();
  const fichier = formulaire.get("fichier");

  if (!(fichier instanceof File)) {
    return NextResponse.json({ error: "Aucun fichier reçu" }, { status: 400 });
  }

  const extension = EXTENSIONS_PAR_MIME[fichier.type];
  if (!extension) {
    return NextResponse.json(
      { error: "Format non supporté (jpeg, png, webp ou gif uniquement)" },
      { status: 400 },
    );
  }

  if (fichier.size > TAILLE_MAX_OCTETS) {
    return NextResponse.json(
      { error: "Fichier trop volumineux (5 Mo maximum)" },
      { status: 400 },
    );
  }

  const nomFichier = `${randomUUID()}.${extension}`;
  await mkdir(DOSSIER_UPLOADS, { recursive: true });
  await writeFile(
    path.join(DOSSIER_UPLOADS, nomFichier),
    Buffer.from(await fichier.arrayBuffer()),
  );

  return NextResponse.json({ url: `/uploads/${nomFichier}` }, { status: 201 });
}
