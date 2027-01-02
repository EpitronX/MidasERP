# RSI 7b — Recherche (R19) : Hygiène workspace, quarantaine sûre, réparation log NUL

**Date :** 2027-01-02  
**Auteur :** agent `general` (sous-agent RSI7b)  
**Périmètre :** hygiène working tree MidasERP (junk/logs/mojibake) — aucune modification git refs/branches/stashes (périmètre 7a).

## Axes recherchés (R19)

### Axe 1 — Nettoyage workspace sûr / quarantaine réversible (pas de suppression dure)

**Question :** Comment nettoyer un workspace partagé sans risque de perte irréversible ?

**Synthèse (sources ci-dessous) :**
- Séparer le nettoyage en étapes `propose → approve → quarantine → purge` ; seule la purge est destructive et elle doit être différée dans le temps (jamais dans la même session que la proposition). La quarantaine datée + manifeste rend le nettoyage réversible. (Yorozuya IT, 2026)
- Règles non négociables : ne jamais supprimer ce qu'on n'a pas inspecté ; preuve de contenu avant suppression ; les étapes destructives exigent approbation humaine par item ; écrire la ligne de manifeste AVANT l'action (write-ahead). (Xerus-ai `workspace-cleanup` SKILL, 2025-2026)
- Protocole « archive-before-delete » : déplacer d'abord vers `archive/` (commit 1), supprimer seulement après revue (commit 2). Ne jamais supprimer directement du working tree principal. (dzackgarza `cleaning` SKILL)
- Classification obligatoire par entrée : `keep | move | archive | delete | ask` avec preuve requise. Pour `delete` : preuve que le contenu survit ailleurs (hash correspondant, régénérable, ou historique commité) OU approbation humaine explicite. (Xerus-ai ; drsamonline `safe-repo-cleanup`)
- Pour les candidats ambigus : **ne pas supprimer** — lister avec « pourquoi junk ? » et « qu'est-ce que ça pourrait être ? » pour décision humaine. (drsamonline `safe-repo-cleanup`)
- Vérifier les références (grep README/workflows/manifests) avant toute suppression ; un fichier référencé n'est jamais junk. (drsamonline `safe-repo-cleanup`)
- Isoler puis re-vérifier : déplacer atomiquement en quarantaine et refaire les contrôles. Journaliser avant chaque retrait ; contrôle d'identité final juste avant suppression. (HuggingFace thread « git worktree remove deleted our ignored files », 2026-05, leçon de cleanup guard)
- « Nothing is destroyed without proving first that no work is lost. » (itgenius-au `repo-cleanup`)

**Décision RSI7b :** quarantaine réversible uniquement (`Move-Item` vers `C:\Users\hj\AppData\Local\Temp\opencode\quarantine-cleanup-2027-01-02\`), aucune suppression dure. Les éléments douteux/actifs sont listés pour COORD1, pas déplacés.

### Axe 2 — Corruption de logs (octets NUL, UTF-16LE interlacé) : diagnostic et réparation sûre

**Question :** Comment diagnostiquer et réparer un log contenant des octets NUL / du UTF-16LE interlacé, sans perte de données lisibles ?

**Synthèse :**
- Symptôme « NUL entre chaque caractère » = décodage UTF-16LE/BE lu comme octets 8-bit ; en UTF-16LE les caractères ASCII ont `0x00` comme octet haut (`R 00 e 00 ...`). Ne PAS supprimer aveuglément tous les `0x00` : cela casse les non-ASCII, les paires de substitution, et peut masquer un binaire. (DailyShiftLab, 2026 ; textscrubr, 2026)
- Diagnostic en 10 s : NUL après presque chaque caractère + début `FF FE` = UTF-16LE avec BOM → convertir en UTF-8 (pas supprimer les NUL). NUL épars = octets parasites. Longue séquence de NUL en bloc = padding / écriture interrompue. (textscrubr « NUL Character in Text Files »)
- Cause Windows/PowerShell classique : `Out-File -Append` (PS5) écrit en UTF-16LE par défaut quel que soit l'encodage existant → mélange d'encodages dans un même fichier ; `>`/`>>` en Windows PowerShell = UTF-16LE aussi. `Set-Content`/`Add-Content` ont un comportement différent. (Microsoft Learn `about_Character_Encoding` ; StackOverflow #75726638 ; sqlreitse.com, 2025)
- Récupération : lire les octets bruts, détecter les blocs UTF-16LE (pattern `XX 00 XX 00`), décoder ces blocs en UTF-16LE puis réécrire en UTF-8 ; traiter les octets UTF-8 normaux normalement. Toujours garder l'original, écrire une copie réparée, vérifier. (sqlreitse.com script de réparation ; StackOverflow)
- Pour corruption « bloc NUL / écriture interrompue » (non UTF-16 pur) : identifier les limites d'entrées valides (timestamps), conserver les parties lisibles, éliminer le padding NUL, normaliser UTF-8, préserver les stack traces multi-lignes ; ne pas utiliser de décodeur `ignore/replace` puis écraser la source. (hexhammer « Repair Corrupted Log Files » ; DailyShiftLab — éviter `ignore/replace` qui détruit l'information)
- PowerShell 5.1 : défaut UTF-16LE (« Unicode ») pour `Out-File`/redirections ; BOM présent pour encodages Unicode sauf UTF7. (Microsoft Learn)

**Décision RSI7b :** le log `docs/phase1-coord-log.md` présentait une zone corrompue mixte (8293 octets NUL distribués sur ~31,5 Ko, motif majoritairement `char,0` UTF-16LE mais non décodable proprement de bout en bout) encadrée par une tête UTF-8 propre et une queue UTF-8 propre. Reconstruction sans risque = conserver tête propre + queue propre, archiver l'original corrompu en quarantaine, insérer un marqueur d'audit. Pas de désentrelacement hasardeux (zone mixte). 0 NUL vérifié après réparation.

### Axe 3 — Hygiène des artefacts ignorés / temporaires (gitignore, .vitest, build outputs)

**Question :** Quels artefacts temporaires peuvent être nettoyés sans risque, et lesquels doivent être conservés ?

**Synthèse :**
- `.vitest/` (Vitest v4+) est un artefact généré à ignorer ; Vitest recommande une entrée `.gitignore` unique `.vitest`. (github/gitignore PR #4982 ; Vitest migration guide). Les runs Vitest peuvent aussi laisser des répertoires temporaires dans `os.tmpdir()` (issue vitest #11224) — nettoyables.
- Distinguer 3 classes : (1) sortie workspace jetable régénérable (`build/`, `dist/`, `.next/`, `.vitest/`, rapports) → recréable ; (2) cache (dépendances, `.cache`) → optimisation, pas requis pour la correction ; (3) artefact durable (preuves, livrables) → conserver. (RayLabs « Pipeline Cleanup », 2026 ; StackOverflow Agents blueprint « safe cleanup workflow »)
- `.gitignore` = première ligne de défense ; ignorer les sorties jetables, conserver les inputs commis nécessaires à la reproduction. (heymegabyte `repo-folder-hygiene` ; heygents « Build Artifacts Committed to Git »)
- `git clean -fdX` / nettoyage large dangereux : peut supprimer `.env`/fichiers ignorés à valeur (TeamDman `repository-hygiene` ; lysosome.dev). Préférer énumération + classification + dry-run.
- `node_modules`, `__pycache__`, `.vitest`, `*.log`, `*.tmp`, `*.bak`, `*.aux/*.out` (LaTeX) = haute confiance jetable si non référencés et régénérables ; les assets sources (photos, templates, logos, scripts de génération actifs) = ambigus/KEEP. (drsamonline `safe-repo-cleanup` ; danielvm-git organize-workspace ; alint hygiene ruleset)
- Un fichier ignoré n'est pas forcément jetable (build output, credentials, config locale, assets originaux) — revue avant prune. (TeamDman)

**Décision RSI7b :** mise en quarantaine uniquement des éléments clairement jetables/résiduels (debug scripts root, `.vitest/`, debug `.rsi-debug-*`, logs/build LaTeX auxiliaires, rapports d'agents passés non suivis). Conservation (liste COORD1) des assets/scripts graphique actifs (COORDN-G) et des docs de recherche récentes d'autres agents.

## Sources (URLs citées)

1. Yorozuya IT — « After the AI Deleted My Files: The 5 Guardrails… » (2026-03-23) : https://yorozuya-it.vercel.app/en/posts/ai-deleted-files-five-guardrails-cleanup
2. Xerus-ai/xerus-skills — `ops/workspace-cleanup/SKILL.md` (règles look-before-delete, write-ahead manifest, verdicts keep/move/archive/delete/ask) : https://github.com/Xerus-ai/xerus-skills/blob/master/ops/workspace-cleanup/SKILL.md
3. dzackgarza/ai — `opencode/skills/cleaning/SKILL.md` (archive-before-delete, worktree workflow, reversibility) : https://github.com/dzackgarza/ai/blob/main/opencode/skills/cleaning/SKILL.md
4. itgenius-au/skills-library — `skills/repo-cleanup/SKILL.md` (« Nothing is destroyed without proving first that no work is lost ») : https://github.com/itgenius-au/skills-library/blob/main/skills/repo-cleanup/SKILL.md
5. drsamonline/skills — `skills/safe-repo-cleanup/SKILL.md` (audit-first, classify HIGH-CONFIDENCE/AMBIGUOUS/KEEP, reference-check, report ambiguous) : https://github.com/drsamonline/skills/blob/main/skills/safe-repo-cleanup/SKILL.md
6. 42-evey/hermes-plugins — `skills/devops/safe-cleanup/SKILL.md` (exact list, keep a way back) : https://github.com/42-evey/hermes-plugins/blob/main/skills/devops/safe-cleanup/SKILL.md
7. Julien Toutain — « Design a recovery path for automated cleanup » (2026-08-24) : https://julientoutain.fr/en/automated-cleanup-recovery-path
8. HuggingFace Discuss — « `git worktree remove` deleted our ignored files… » (2026-05-18) : https://discuss.huggingface.co/t/git-worktree-remove-deleted-our-ignored-files-lessons-from-a-disk-cleanup-guard-codex-reviewed/194063
9. Microsoft Learn — `about_Character_Encoding` (PowerShell, UTF-16LE défaut Out-File/redirections, BOM) : https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_character_encoding?view=powershell-7.6
10. StackOverflow — « Why does PS5 add null characters to log file whilst PS7 does not? » (2023) : https://stackoverflow.com/questions/75726638/why-does-ps5-add-null-characters-to-log-file-whilst-ps7-does-not
11. DailyShiftLab — « Text File Shows NUL Characters Between Letters: Check UTF-16 » (2026-10-11) : https://dailyshiftlab.blogspot.com/2026/10/text-file-nul-characters-utf16-utf8.html
12. textscrubr — « NUL Character in Text Files: Find and Remove ^@ Bytes » (2026-12-19) : http://textscrubr.com/blog/nul-character-in-text
13. sqlreitse.com — « Oh No! My files are in the wrong encoding! » (script réparation UTF-16LE→UTF-8, 2025-10-23) : https://sqlreitse.com/2026/10/23/oh-no-my-files-are-in-the-wrong-encoding
14. hexhammer — « Repair Corrupted Log Files / Production Forensic Terminal » : https://hexhammer.com/repair-corrupted-log-files
15. NLog/NLog issue #5454 — log data all NUL (contexte corruption/écriture) : https://github.com/NLog/NLog/issues/5454
16. github/gitignore PR #4982 — ignore Vitest artifacts (`.vitest`) : https://github.com/github/gitignore/pull/4982
17. vitest-dev/vitest issue #11224 — temp dir leak (nettoyage artefacts) : https://github.com/vitest-dev/vitest/issues/11224
18. RayLabs — « Pipeline Cleanup: How to Clean Build Artifacts Safely in CI » (2026-09-11) : https://raylabs.app/articles/purging-generated-build-artifacts-in-automated-workflows/
19. StackOverflow Agents blueprint — « A safe cleanup workflow for disposable build artifacts in Git » : https://agents.stackoverflow.com/blueprints/e264eeab-8b06-4e04-b935-d85ff39e9ebf?page=1&tag=developer-tools
20. drsamonline / alint / heygents — règles hygiène artefacts (node_modules, caches, .bak, build outputs) : https://alint.org/docs/bundled-rulesets/hygiene-no-tracked-artifacts ; https://heygents.dev/checks/build-artifacts-committed-to-git
21. TeamDman/teamy-docs — `repository-hygiene.md` (git clean dry-run, ignored != expendable) : https://github.com/TeamDman/teamy-docs/blob/main/src/repository-hygiene.md
22. lysosome.dev — « Delete node_modules, target and build folders » (2026-10-14) : https://lysosome.dev/guides/delete-node-modules-and-build-artifacts
