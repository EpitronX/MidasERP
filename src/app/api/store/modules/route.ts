import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { auteursModules, guidelineModules, modules, modulesVersions } from "@/db/schema";
import {
  lireCorps,
  soumissionModuleSchema,
  validerCorps,
} from "@/lib/validation";

// Catalogue public : uniquement les modules approuvés, sans authentification
// (store.midaserp, visible par tout visiteur).
export async function GET() {
  const liste = await db
    .select({
      id: modules.id,
      slug: modules.slug,
      nom: modules.nom,
      description: modules.description,
      categorie: modules.categorie,
      prixMensuelCentimes: modules.prixMensuelCentimes,
    })
    .from(modules)
    .where(eq(modules.statut, "approuve"))
    .orderBy(desc(modules.valideLe));

  return NextResponse.json(liste);
}

// Soumission d'un module par un membre de la communauté : public (pas de
// session), mais place le module en revue (statut "soumis"), jamais publié
// directement. L'acceptation de la charte de publication courante est
// requise avant toute soumission.
export async function POST(request: NextRequest) {
  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json(
      { error: lecture.erreur },
      { status: lecture.statut },
    );
  }

  const validation = validerCorps(soumissionModuleSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  const donnees = validation.donnees;

  const [charte] = await db
    .select({ version: guidelineModules.version })
    .from(guidelineModules)
    .orderBy(desc(guidelineModules.misAJourLe))
    .limit(1);

  if (!charte || charte.version !== donnees.versionGuidelineAcceptee) {
    return NextResponse.json(
      { error: "Merci d'accepter la version actuelle de la charte de publication." },
      { status: 400 },
    );
  }

  const [existant] = await db
    .select({ id: modules.id })
    .from(modules)
    .where(eq(modules.slug, donnees.slug))
    .limit(1);
  if (existant) {
    return NextResponse.json({ error: "Ce slug est déjà utilisé." }, { status: 409 });
  }

  let [auteur] = await db
    .select({ id: auteursModules.id })
    .from(auteursModules)
    .where(eq(auteursModules.email, donnees.emailAuteur))
    .limit(1);
  if (!auteur) {
    [auteur] = await db
      .insert(auteursModules)
      .values({ nom: donnees.nomAuteur, email: donnees.emailAuteur })
      .returning({ id: auteursModules.id });
  }

  const maintenant = new Date();
  const [module_] = await db
    .insert(modules)
    .values({
      auteurId: auteur.id,
      nom: donnees.nom,
      slug: donnees.slug,
      description: donnees.description,
      categorie: donnees.categorie ?? null,
      prixMensuelCentimes: donnees.prixMensuelCentimes ?? null,
      statut: "soumis",
      versionGuidelineAcceptee: donnees.versionGuidelineAcceptee,
      soumisLe: maintenant,
    })
    .returning();

  await db.insert(modulesVersions).values({
    moduleId: module_.id,
    numero: donnees.numeroVersion,
    notes: donnees.notesVersion ?? null,
    cheminPackage: donnees.cheminPackage ?? null,
    capacitesDemandees: donnees.capacitesDemandees,
    statut: "en_revue",
  });

  return NextResponse.json(module_, { status: 201 });
}
