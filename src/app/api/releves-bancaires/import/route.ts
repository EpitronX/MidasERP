import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { relevesBancairesImports, relevesBancairesLignes } from "@/db/schema-metier";
import { verifierDroit, obtenirSession } from "@/lib/autorisation";
import {
  parserReleveAvecRapport,
  type ResultatReleve,
} from "@/lib/releve-bancaire-import";

const TAILLE_MAX_OCTETS = 5 * 1024 * 1024;
// C4 : on renvoie au plus les 20 premiers rejets détaillés (l'UI affiche
// « N lignes ignorées » + un extrait) ; le compte total reste exact grâce
// à `nombreRejets`.
const NOMBRE_REJETS_MAX_REPONSE = 20;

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

  let rapport: ResultatReleve;
  try {
    rapport = parserReleveAvecRapport(contenu, format);
  } catch (erreur) {
    return NextResponse.json(
      { error: erreur instanceof Error ? erreur.message : "Fichier illisible" },
      { status: 400 },
    );
  }
  const lignesBrutes = rapport.lignes;

  if (lignesBrutes.length === 0) {
    return NextResponse.json(
      { error: "Aucune ligne exploitable dans ce fichier" },
      { status: 400 },
    );
  }

  // E4 (2ᵉ volet) : une erreur Postgres (contrainte, connexion, type…) ne
  // doit pas planter la route : on répond 500 JSON propre, message générique
  // (aucune fuite d'interne) — la transaction reste atomique (rollback).
  let resultat;
  try {
    resultat = await db.transaction(async (tx) => {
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
  } catch (erreur) {
    console.error("[releves-bancaires/import] echec de la transaction :", erreur);
    return NextResponse.json(
      { error: "Échec de l'import du relevé (erreur de base de données)" },
      { status: 500 },
    );
  }

  // Compat UI : `import` et `lignes` sont conservés tels quels ; on ajoute
  // le compteur et l'extrait des rejets pour afficher « N lignes ignorées ».
  return NextResponse.json(
    {
      ...resultat,
      nombreRejets: rapport.rejets.length,
      rejets: rapport.rejets.slice(0, NOMBRE_REJETS_MAX_REPONSE),
    },
    { status: 201 },
  );
}
