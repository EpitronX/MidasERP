import { db } from "../db";
import { traductionsInterface } from "../db/schema-metier";
import { languesCiblesInterface, traductionConfiguree, traduireTexte } from "../lib/traduction";
import { CLES_INTERFACE_FR } from "../lib/i18n-interface";

// D4 : traduction automatique DeepL de l'interface de gestion et des PDF
// générés, même principe que src/scripts/traduire-vitrine.ts mais pour des
// clés de texte fixes plutôt que du contenu éditorial.
//
// Usage : DATABASE_URL=... DEEPL_API_KEY=... INTERFACE_LANGUES_CIBLES=en,de \
//   npm run interface:traduire
async function main() {
  const langues = languesCiblesInterface();
  if (langues.length === 0) {
    console.log("INTERFACE_LANGUES_CIBLES non défini, rien à traduire.");
    return;
  }
  if (!traductionConfiguree()) {
    console.log("DEEPL_API_KEY non défini, rien à traduire.");
    return;
  }

  for (const [cle, texteFr] of Object.entries(CLES_INTERFACE_FR)) {
    for (const langue of langues) {
      const valeur = await traduireTexte(texteFr, langue);
      await db
        .insert(traductionsInterface)
        .values({ cle, langue, valeur })
        .onConflictDoUpdate({
          target: [traductionsInterface.cle, traductionsInterface.langue],
          set: { valeur, traduitLe: new Date() },
        });
    }
    console.log(`Clé "${cle}" traduite (${langues.join(", ")}).`);
  }
}

main()
  .then(() => process.exit(0))
  .catch((erreur) => {
    console.error(erreur);
    process.exit(1);
  });
