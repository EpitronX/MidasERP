import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { verifierDroit } from "@/lib/autorisation";
import { enregistrerObjet } from "@/lib/stockage-s3";

// Taille maximale d'upload (Mo), par palier : 1 Mo inclus même au palier
// gratuit, davantage réservé aux paliers payants via
// PAGES_PUBLIQUES_MAX_MO injecté au conteneur à l'installation.
function tailleMaxOctets(): number {
  const valeur = process.env.PAGES_PUBLIQUES_MAX_MO;
  const mo = valeur ? Number(valeur) : 1;
  return mo * 1024 * 1024;
}
const EXTENSIONS_PAR_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};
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

  const maxOctets = tailleMaxOctets();
  if (fichier.size > maxOctets) {
    return NextResponse.json(
      { error: `Fichier trop volumineux (${maxOctets / (1024 * 1024)} Mo maximum)` },
      { status: 400 },
    );
  }

  const nomFichier = `${randomUUID()}.${extension}`;
  await enregistrerObjet(
    "public",
    nomFichier,
    Buffer.from(await fichier.arrayBuffer()),
    fichier.type,
  );

  // URL inchangée (/uploads/...) pour ne rien casser côté appelants : servie
  // désormais par src/app/uploads/[...chemin]/route.ts, qui va lire l'objet
  // dans le seau S3/MinIO "public" plutôt que sur le disque du conteneur.
  return NextResponse.json({ url: `/uploads/${nomFichier}` }, { status: 201 });
}
