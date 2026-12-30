// Configuration lint-staged — unique fichier de configuration du dépôt (T-058).
//
// Historique : `.lintstagedrc.json` (Biome + eslint + vitest) avait été supprimé du
// disque mais restait tracké dans l'index : `lint-staged` le détecte via
// `git ls-files --cached` et échoue à chaque commit avec
// « ✖ Failed to read config from file ".lintstagedrc.json" » (ENOENT).
// La suppression de ce fichier tracké (commit T-058) fait disparaître l'erreur.
//
// Le disable de stash se fait côté hook (`.husky/pre-commit`, `--no-stash`) car les
// clés d'options (stash, concurrent…) ne sont PAS acceptées dans ce fichier : toutes
// les clés y sont interprétées comme des motifs de fichiers et feraient échouer la
// validation du config (cf. `node_modules/lint-staged/lib/validateConfig.js`).
export default {
  '*.{ts,tsx}': ['eslint --fix', 'node scripts/tsc-staged.mjs'],
  '*.{json,md,yml,yaml}': ['prettier --write']
};
