import { db } from "../db";
import {
  pagesPubliques,
  pagesPubliquesTraductions,
  vitrineInformations,
  vitrineInformationsTraductions,
} from "../db/schema-metier";
import { languesCibles, traductionConfiguree, traduireTexte } from "../lib/traduction";

// À exécuter chaque nuit (planifié côté infrastructure, pas à la demande
// d'un visiteur) : recalcule les traductions de toutes les pages
// publiques et des informations de la vitrine, pour les langues
// configurées dans VITRINE_LANGUES_CIBLES.
//
// Usage : DATABASE_URL=... DEEPL_API_KEY=... VITRINE_LANGUES_CIBLES=en,de \
//   npm run vitrine:traduire

async function traduirePagesPubliques(langues: string[]) {
  const pages = await db.select().from(pagesPubliques);

  for (const page of pages) {
    for (const langue of langues) {
      const titre = await traduireTexte(page.titre, langue);
      const contenu = await traduireTexte(page.contenu, langue);

      await db
        .insert(pagesPubliquesTraductions)
        .values({ pagePubliqueId: page.id, langue, titre, contenu })
        .onConflictDoUpdate({
          target: [
            pagesPubliquesTraductions.pagePubliqueId,
            pagesPubliquesTraductions.langue,
          ],
          set: { titre, contenu, traduitLe: new Date() },
        });
    }
    console.log(`Page "${page.titre}" traduite (${langues.join(", ")}).`);
  }
}

async function traduireInformations(langues: string[]) {
  const [informations] = await db.select().from(vitrineInformations).limit(1);
  if (!informations) return;

  for (const langue of langues) {
    const texte = await traduireTexte(informations.texte, langue);
    const horaires = informations.horaires
      ? await traduireTexte(informations.horaires, langue)
      : null;

    await db
      .insert(vitrineInformationsTraductions)
      .values({ vitrineInformationsId: informations.id, langue, texte, horaires })
      .onConflictDoUpdate({
        target: [
          vitrineInformationsTraductions.vitrineInformationsId,
          vitrineInformationsTraductions.langue,
        ],
        set: { texte, horaires, traduitLe: new Date() },
      });
  }
  console.log(`Informations de la vitrine traduites (${langues.join(", ")}).`);
}

async function main() {
  if (!traductionConfiguree()) {
    console.log("DEEPL_API_KEY non défini : rien à traduire.");
    return;
  }

  const langues = languesCibles();
  if (langues.length === 0) {
    console.log("VITRINE_LANGUES_CIBLES non défini : rien à traduire.");
    return;
  }

  await traduirePagesPubliques(langues);
  await traduireInformations(langues);
}

main()
  .then(() => process.exit(0))
  .catch((erreur) => {
    console.error(erreur);
    process.exit(1);
  });
