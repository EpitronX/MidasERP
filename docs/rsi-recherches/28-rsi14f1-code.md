# 28 — RSI 14-F1 (code fichier-à-fichier) : sources en ligne

Date : 2027-01-02  
Mission : RSI 14-F1 (passe 1/3 « RSI TRIPLE granularité fine », audit CODE fichier-à-fichier, lecture seule).  
Périmètre : encodage/UTF-8, conventions API route handlers, hygiène repo (dead code/exports), revue par fichier.

## Sources consultées (2-3 + compléments)

1. **Prism Review — Code Review Checklist and REVIEW.md Template (2026)**  
   https://prismreview.dev/blog/code-review-checklist  
   Pertinence : checklist de revue structurée (correctness, sécurité, maintenabilité, conventions). Rappelle de vérifier l'encodage/validation des entrées aux frontières, la cohérence des patterns de route et le rejet des changements qui divergent des conventions du dépôt sans justification. Utile pour cadrer la passe « conventions API/UI » fichier par fichier.

2. **Knip (documentation officielle) — trouver le code/exports/dépendances inutilisés en TS/JS**  
   https://knip.dev/ (et guide « unused exports » : https://dev.to/repowise/typescript-unused-exports-what-52-popular-ts-repos-carry-and-how-to-clean-yours-with-knip-52j3)  
   Pertinence : détection automatique des exports/fichiers morts par graphe d'imports (alternative fiable à l'échantillonnage manuel). Confirme la méthode : partir des entry points, construire le graphe, supprimer d'abord les fichiers/exports non référencés puis relancer le typecheck. Justifie de signaler les candidats « dead code » (ex. libs sans import) comme P3 à confirmer par graphe.

3. **GitHub / open-mercato skills — review-checklist (encodage & frontières)**  
   https://github.com/open-mercato/skills/blob/main/skills/om-code-review/references/review-checklist.md  
   Pertinence : point explicite « Are encoding boundaries respected — bytes vs characters, declared charset vs actual content? » + contrôles de cohérence aux frontières. Étaye le choix d'un verdict encodage au niveau **codepoints/bytes** (et non au rendu console cp1252, source de faux positifs).

4. **OWASP — Code Review Guide (référence générale sécurité/validation)**  
   https://owasp.org/www-project-code-review-guide/  
   Pertinence : principe « validation systématique des entrées, contrôle d'accès centralisé, gestion d'erreurs cohérente ». Sert de référence pour juger les routes API qui dérogent au pattern `verifierDroit`/`validerCorps` (distinguer dérogation justifiée — webhook/signature, endpoint public auth — d'un oubli).

## Synthèse (liens avec la passe 14-F1)

- **Encodage** : la preuve doit être au niveau bytes/codepoints (U+FFFD = EF BF BD réel dans le blob) ; le rendu console Windows cp1252 produit des faux positifs (confirmé pendant la passe sur les TODO affichés corrompus alors que les bytes sont UTF-8 propres). → verdict par scan binaire du blob `git show origin/main:<fichier>`.
- **Conventions API** : un handler CRUD standard doit commencer par `verifierDroit` + retourner `refus` ; les corps validés par zod/`validerCorps` ; DELETE via `supprimerParId` quand c'est une suppression par id générique. Les dérogations légitimes (webhooks signés, auth login/logout, public API `verifierDroitApiPublique`, S2S clé interne, accès scopé artiste `/api/moi/*`) doivent être explicites et documentées dans le code.
- **Hygiène/dead code** : le scan par graphe (Knip) est la référence pour les exports morts ; l'absence d'import est un signal (P3) à confirmer (pas de faux positif sur imports dynamiques/entry points). Les `console.log` en scripts CLI/seed sont tolérables ; en route API ils sont un smell (P2).
- **Revue fichier-à-fichier** : combiner un scan automatisé exhaustif (inventaire, patterns) + relecture ciblée des suspects (ce qui a été fait ici) maximise le ratio signal/bruit sur ~667 fichiers.
