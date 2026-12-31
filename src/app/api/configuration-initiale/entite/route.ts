import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { parametresEntite } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import {
  lireCorps,
  parametresEntiteSchema,
  validerCorps,
} from "@/lib/validation";

// Singleton (une seule ligne) : l'entité juridique de l'association, qui
// sert aussi d'« entité facturante » affichée sur les PDF générés (D2 :
// pas de vraie séparation multi-société, juste ce texte). GET renvoie null
// tant que l'assistant de configuration initiale n'a jamais été rempli.
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "parametresEntite", "lecture");
  if (refus) return refus;

  const [ligne] = await db.select().from(parametresEntite).limit(1);
  return NextResponse.json(ligne ?? null);
}

// PATCH plutôt que POST : il n'y a jamais qu'une ligne, créée à la première
// sauvegarde puis mise à jour ensuite (upsert). L'assistant peut être
// relancé pour corriger l'entité sans perdre onboardingTermineLe.
export async function PATCH(request: NextRequest) {
  const refus = verifierDroit(request, "parametresEntite", "ecriture");
  if (refus) return refus;

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }
  const validation = validerCorps(parametresEntiteSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [existant] = await db.select().from(parametresEntite).limit(1);

  const valeurs = {
    nom: validation.donnees.nom,
    formeJuridique: validation.donnees.formeJuridique || null,
    siret: validation.donnees.siret || null,
    adresseLigne1: validation.donnees.adresseLigne1 || null,
    adresseLigne2: validation.donnees.adresseLigne2 || null,
    codePostal: validation.donnees.codePostal || null,
    ville: validation.donnees.ville || null,
    pays: validation.donnees.pays || "France",
    tvaIntracommunautaire: validation.donnees.tvaIntracommunautaire || null,
    telephone: validation.donnees.telephone || null,
    email: validation.donnees.email || null,
    siteWeb: validation.donnees.siteWeb || null,
    deviseReference: validation.donnees.deviseReference || "EUR",
    misAJourLe: new Date(),
  };

  const [resultat] = existant
    ? await db
        .update(parametresEntite)
        .set(valeurs)
        .where(eq(parametresEntite.id, existant.id))
        .returning()
    : await db.insert(parametresEntite).values(valeurs).returning();

  return NextResponse.json(resultat);
}

// Marque l'assistant comme terminé (étape finale, après entité + TVA ;
// l'import de soldes reste facultatif et peut être relancé après coup).
export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "parametresEntite", "ecriture");
  if (refus) return refus;

  const [existant] = await db.select().from(parametresEntite).limit(1);
  if (!existant) {
    return NextResponse.json(
      { error: "Renseignez d'abord l'entité juridique (PATCH)." },
      { status: 409 },
    );
  }

  const [resultat] = await db
    .update(parametresEntite)
    .set({ onboardingTermineLe: new Date() })
    .where(eq(parametresEntite.id, existant.id))
    .returning();

  return NextResponse.json(resultat);
}
