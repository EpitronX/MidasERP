import { desc, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { auteursModules, modules, modulesVersions } from "@/db/schema";
import { verifierDroit } from "@/lib/autorisation";
import {
  lireCorps,
  moduleAdminMajSchema,
  soumissionModuleSchema,
  validerCorps,
} from "@/lib/validation";

// Gestion du catalogue de modules depuis l'interface d'administration
// (registre central). Le GET n'a aucun filtre de statut : l'administrateur
// doit voir brouillons, soumis, en revue, approuvés, rejetés et suspendus.
// La table "modules" est dans la MATRICE RBAC (src/lib/autorisation.ts).
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "modules", "lecture");
  if (refus) return refus;

  const liste = await db
    .select({
      id: modules.id,
      slug: modules.slug,
      nom: modules.nom,
      description: modules.description,
      categorie: modules.categorie,
      prixMensuelCentimes: modules.prixMensuelCentimes,
      statut: modules.statut,
      soumisLe: modules.soumisLe,
      valideLe: modules.valideLe,
    })
    .from(modules)
    .orderBy(desc(modules.soumisLe));

  return NextResponse.json(liste);
}

// Création d'une fiche module avec le même schéma que la soumission
// publique (soumissionModuleSchema, cf. /api/store/modules) : auteur
// upserté, ligne en statut "soumis" et première version enrevue. La
// vérification de la charte reste du côté de la revue : ici c'est
// l'administrateur qui crée la fiche, il consigne la version acceptée
// telle quelle.
export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "modules", "ecriture");
  if (refus) return refus;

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
  const d = validation.donnees;

  const [existant] = await db
    .select({ id: modules.id })
    .from(modules)
    .where(eq(modules.slug, d.slug))
    .limit(1);
  if (existant) {
    return NextResponse.json(
      { error: "Ce slug est déjà utilisé." },
      { status: 409 },
    );
  }

  let [auteur] = await db
    .select({ id: auteursModules.id })
    .from(auteursModules)
    .where(eq(auteursModules.email, d.emailAuteur))
    .limit(1);
  if (!auteur) {
    [auteur] = await db
      .insert(auteursModules)
      .values({ nom: d.nomAuteur, email: d.emailAuteur })
      .returning({ id: auteursModules.id });
  }

  const maintenant = new Date();
  const [cree] = await db
    .insert(modules)
    .values({
      auteurId: auteur.id,
      nom: d.nom,
      slug: d.slug,
      description: d.description,
      categorie: d.categorie ?? null,
      prixMensuelCentimes: d.prixMensuelCentimes ?? null,
      statut: "soumis",
      versionGuidelineAcceptee: d.versionGuidelineAcceptee,
      soumisLe: maintenant,
    })
    .returning();

  await db.insert(modulesVersions).values({
    moduleId: cree.id,
    numero: d.numeroVersion,
    notes: d.notesVersion ?? null,
    cheminPackage: d.cheminPackage ?? null,
    capacitesDemandees: d.capacitesDemandees,
    statut: "en_revue",
  });

  return NextResponse.json(cree, { status: 201 });
}

// Correction d'une fiche existante : l'identifiant voyage dans le corps
// (moduleAdminMajSchema) puisque la route n'a pas de segment dynamique.
// Le slug étant unique, un conflit est signalé en 409 plutôt que par une
// erreur de contrainte en 500.
export async function PATCH(request: NextRequest) {
  const refus = verifierDroit(request, "modules", "ecriture");
  if (refus) return refus;

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json(
      { error: lecture.erreur },
      { status: lecture.statut },
    );
  }

  const validation = validerCorps(moduleAdminMajSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  const d = validation.donnees;

  const [moduleExistant] = await db
    .select({ id: modules.id })
    .from(modules)
    .where(eq(modules.slug, d.slug))
    .limit(1);
  if (moduleExistant && moduleExistant.id !== d.id) {
    return NextResponse.json(
      { error: "Ce slug est déjà utilisé." },
      { status: 409 },
    );
  }

  const [misAJour] = await db
    .update(modules)
    .set({
      nom: d.nom,
      slug: d.slug,
      description: d.description,
      categorie: d.categorie ?? null,
      prixMensuelCentimes: d.prixMensuelCentimes ?? null,
      statut: d.statut,
    })
    .where(eq(modules.id, d.id))
    .returning();

  if (!misAJour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(misAJour);
}
