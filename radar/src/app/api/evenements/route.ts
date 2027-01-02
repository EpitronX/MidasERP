import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { evenements } from "@/db/schema";
import { nouvelEvenementSchema, contientProbablementUnMotDePasse } from "@/lib/validation";
import { normaliserNom } from "@/lib/normalisation";
import {
  trouverOuCreerStructure,
  trouverOuCreerLieu,
  calculerAlertePourLieu,
  listerEvenementsPublics,
  enregistrerSourceManuelle,
} from "@/lib/repo";

// Lecture publique, sans compte : liste blanche de champs uniquement.
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const liste = await listerEvenementsPublics({
    depuis: searchParams.get("depuis") ?? undefined,
    jusqua: searchParams.get("jusqua") ?? undefined,
  });
  return NextResponse.json(liste);
}

// "Ajouter une date" en 30 secondes. Saisie optionnelle, jamais bloquante :
// l'alerte "déjà pris" est informative, elle n'empêche jamais la création.
export async function POST(request: NextRequest) {
  const corps = await request.json();
  const validation = nouvelEvenementSchema.safeParse(corps);
  if (!validation.success) {
    return NextResponse.json({ error: validation.error.flatten() }, { status: 400 });
  }
  const donnees = validation.data;

  for (const champ of [donnees.titre, donnees.nomStructure, donnees.nomLieu]) {
    if (contientProbablementUnMotDePasse(champ)) {
      return NextResponse.json(
        { error: "Ce champ ne doit pas contenir de mot de passe." },
        { status: 400 },
      );
    }
  }

  const structure = await trouverOuCreerStructure(donnees.nomStructure, donnees.ville ?? null);
  const lieu = await trouverOuCreerLieu(donnees.nomLieu, donnees.ville ?? null);

  const { normalise: titreNormalise } = normaliserNom(donnees.titre);

  const [cree] = await db
    .insert(evenements)
    .values({
      structureId: structure.id,
      lieuId: lieu.id,
      date: donnees.date,
      heure: donnees.heure ?? null,
      titre: donnees.titre,
      titreNormalise,
      placesHumoristes: donnees.placesHumoristes ?? null,
      typeRemuneration: donnees.typeRemuneration ?? "non_precise",
      niveauRecherche: donnees.niveauRecherche ?? null,
      lienBilletterie: donnees.lienBilletterie ?? null,
      statut: "confirme",
      saisieManuelle: true,
    })
    .returning();

  await enregistrerSourceManuelle(cree.id);

  const alerte = await calculerAlertePourLieu({
    lieuId: lieu.id,
    date: donnees.date,
    structureIdDemandeuse: structure.id,
  });

  return NextResponse.json({ evenement: cree, alerteDejaPris: alerte }, { status: 201 });
}
