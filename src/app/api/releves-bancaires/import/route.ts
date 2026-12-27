import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { relevesBancairesImports, relevesBancairesLignes } from "@/db/schema-metier";
import { verifierDroit, obtenirSession } from "@/lib/autorisation";
import { parserReleve } from "@/lib/releve-bancaire-import";

const TAILLE_MAX_OCTETS = 5 * 1024 * 1024;

// Import manuel d'un relevé bancaire (CSV ou OFX) : aucune donnée n'est
// envoyée à un prestataire externe, tout est parsé côté serveur. Le format
// est déduit de l'extension du fichier, pas du Content-Type (les
// navigateurs/banques n'envoient pas toujours un type MIME fiable pour
// l'OFX).
export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "relevesBancaires", "ecriture");
  if (refus) return refus;
  const session = obtenirSession(request);

  const formulaire = await request.formData();
  const fichier = formulaire.get("fichier");
  if (!(fichier instanceof File)) {
    return NextResponse.json({ error: "Aucun fichier reçu" }, { status: 400 });
  }
  if (fichier.size > TAILLE_MAX_OCTETS) {
    return NextResponse.json(
      { error: `Fichier trop volumineux (${TAILLE_MAX_OCTETS / (1024 * 1024)} Mo maximum)` },
      { status: 400 },
    );
  }

  const format = fichier.name.toLowerCase().endsWith(".ofx") ? "ofx" : "csv";
  const contenu = await fichier.text();

  let lignesBrutes;
  try {
    lignesBrutes = parserReleve(contenu, format);
  } catch (erreur) {
    return NextResponse.json(
      { error: erreur instanceof Error ? erreur.message : "Fichier illisible" },
      { status: 400 },
    );
  }

  if (lignesBrutes.length === 0) {
    return NextResponse.json(
      { error: "Aucune ligne exploitable dans ce fichier" },
      { status: 400 },
    );
  }

  const resultat = await db.transaction(async (tx) => {
    const [importCree] = await tx
      .insert(relevesBancairesImports)
      .values({
        nomFichier: fichier.name,
        format,
        nombreLignes: lignesBrutes.length,
        importeParId: session?.userId ?? null,
      })
      .returning();

    const lignesCreees = await tx
      .insert(relevesBancairesLignes)
      .values(
        lignesBrutes.map((ligne) => ({
          importId: importCree.id,
          dateOperation: ligne.date,
          libelle: ligne.libelle,
          montant: String(ligne.montant),
        })),
      )
      .returning();

    return { import: importCree, lignes: lignesCreees };
  });

  return NextResponse.json(resultat, { status: 201 });
}
