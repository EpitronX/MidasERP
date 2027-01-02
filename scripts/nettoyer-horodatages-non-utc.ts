/**
 * Normalise les horodatages non-UTC des fichiers du bus de coordination.
 *
 * Cible principale : `docs/phase1-coord-registry.md` (colonnes Horodatage et
 * Dernier Update). Toute valeur ISO convertible est réécrite en UTC
 * (`AAAA-MM-JJTHH:mm:ssZ`) via `forcerUTC` de `coord-automation.ts`.
 *
 * Mode standalone : `npx.cmd tsx scripts/nettoyer-horodatages-non-utc.ts`
 * Code retour : 0 si aucune erreur, 1 sinon.
 */
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { forcerUTC } from "./coord-automation";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DOCS_DIR = path.join(ROOT, "docs");
const REGISTRY_PATH = path.join(DOCS_DIR, "phase1-coord-registry.md");

function normaliserFichier(chemin: string): { modifie: boolean; changements: number } {
  if (!fs.existsSync(chemin)) return { modifie: false, changements: 0 };
  const original = fs.readFileSync(chemin, "utf-8");
  let changements = 0;
  const lignes = original.split(/\r?\n/);
  const sortie = lignes.map((ligne) => {
    if (!ligne.trim().startsWith("|")) return ligne;
    const morceaux = ligne.split("|");
    // morceaux[0] et le dernier sont vides (autour des `|`) ; on ne touche
    // qu'aux cellules qui ressemblent à des horodatages.
    for (let i = 0; i < morceaux.length; i++) {
      const cellule = morceaux[i].trim();
      if (cellule === "") continue;
      const normalisee = forcerUTC(cellule);
      if (normalisee !== cellule) {
        // Préserver le padding d'origine autant que possible.
        const avant = morceaux[i].match(/^(\s*)/)?.[1] ?? "";
        const apres = morceaux[i].match(/(\s*)$/)?.[1] ?? "";
        morceaux[i] = `${avant}${normalisee}${apres}`;
        changements++;
      }
    }
    return morceaux.join("|");
  });
  const nouveau = sortie.join("\n");
  if (nouveau !== original) {
    fs.writeFileSync(chemin, nouveau, "utf-8");
    return { modifie: true, changements };
  }
  return { modifie: false, changements: 0 };
}

function main(): void {
  console.log("[nettoyer-horodatages-non-utc] démarrage — " + new Date().toISOString());
  if (!fs.existsSync(REGISTRY_PATH)) {
    console.log("[nettoyer-horodatages-non-utc] registre absent — rien à normaliser");
    process.exit(0);
  }
  try {
    const res = normaliserFichier(REGISTRY_PATH);
    console.log(
      `[nettoyer-horodatages-non-utc] ${res.modifie ? "normalisé" : "déjà UTC"} — ${res.changements} horodatage(s) converti(s)`,
    );
    process.exit(0);
  } catch (e) {
    console.error("[nettoyer-horodatages-non-utc] ERREUR:", e);
    process.exit(1);
  }
}

main();