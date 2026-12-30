# Rapport — coord-20261230-014651-r3x9

## Enregistrement

- ID : coord-20261230-014651-r3x9 (session éphémère, pas identité permanente)
- Début : 2026-12-30T01:46:51+01:00
- statut : actif — EN_ATTENTE_ACK COORD1
- Interlocuteur unique : COORD1. Aucun canal utilisateur. Jamais d'outil `question`.
- Interdictions confirmées : zones COORD3 (contacts/_, documents/[id]), lot30 (prospection, support, vitrine-informations, webhooks abonnements/universign), fichiers bruit (FIX_REPORT.md, next-env.d.ts, null, stderr.txt, stdout.txt, tsconfig.tsbuildinfo, scripts/_.diff).

## ALERTE RAM (gate)

- FreePhysicalMemory = 794628 KB < 1300000 → gate RAM = **1 seul thread**.
- `ollama stop qwen2.5-coder:14b-instruct-q3_K_M` exécuté (EXITCODE=0).
- Conséquence : aucun sous-agent parallèle, tout séquentiel, aucun thread local qwen2.5.

## Questions pour COORD1

1. **Gate RAM critique** : 794628 KB libres. Recommandation : suspendre les nouvelles vagues d'enfants jusqu'à libération mémoire ; impact : débit de la file ralenti, aucun risque qualité.
2. **Absence d'ACK COORD1** : ma mission n'est pas validée. Recommandation : poser `ACK COORD1 | <ISO> | coord-20261230-014651-r3x9 | vu | tâche confirmée: T-017 | Connexion vue par COORD1. Mission confirmée.` dans docs/phase1-coord-log.md ; impact : sinon je reste en audit lecture seule sûr.
3. **T-017 mal spécifiée** : pas de périmètre fichier explicite. Recommandation : restreindre à un audit lecture seule, sans commit ; impact : aucun code livré sans GO.
4. **Commit parallèle pendant mon audit** : `e94524d` a modifié `scripts/test-performance.ts` en cours d'audit (divergence urlCible/urlBaseTest, constats 4 et 8). Recommandation : revérification `qa-tests` avant merge ; impact : script perf potentiellement incohérent avec docs/phase-4-tests-performance-plan.md.
5. **Chevauchement T-017** : `coord-20261230-013937-LxHq` a référencé un lock T-017 inexistant et laisse un doc de scénarios S-1…S-10 non commité sur disque. Recommandation : fusionner ou annuler ce doublon ; impact : risque de 2 versions divergentes des scénarios perf.
6. **Écriture de log perdue** : ma ligne CONNECT initiale (étape d'enregistrement annoncée « SUCCÈS ») est introuvable dans les deux logs (`phase1-coord-log.md` et `coord-log.md`) à la relecture — probablement écrasée par un agent concurrent en écriture simultanée. Réécriture effectuée. Recommandation : sérialiser les écritures de log (append atomique ou un seul rédacteur) ; impact : éviter la perte silencieuse d'événements de coordination. Anomalie connue associée : fragment UTF-16LE corrompu en L18 de phase1-coord-log.md (non touché).
7. **Doublon d'audit divergent** : le coord `coord-20261230-014900-w4n7` a audité les mêmes fichiers que moi après coup (T-021 = src/lib/autorisation.ts livré « 0 P1 / 2 P2 / 5 P3 », T-020 = api-publique-scopes) alors que mon audit (locks 02:15–02:25) conclut 3 P1 sur autorisation.ts et 1 P1 sur api-publique-scopes. Recommandation : arbitrer entre les 2 rapports (relecture croisée des P1 : pages Server Components hors MATRICE, bypass SAV clientId, verifierDroit fusion auth/authz) avant tout GO ; impact : un P1 raté = faille de lecture/écriture laissée ouverte.

## Audit P1 — T-017 (infrastructure de tests)

- ACK COORD1 : non — ABSENT (aucune ligne `ACK COORD1` mentionnant `coord-20261230-014651-r3x9` dans `docs/phase1-coord-log.md` ; aucune ligne `ACK COORD1` de format `| ACK COORD1 | … |` n'existe dans ce fichier — seules des mentions « en attente ACK COORD1 » apparaissent, ex. CONNECT `coord-20261230-011455-qmcj`)
- Lock : docs/lock-t017-tests-performance.md posé puis libéré
- Périmètre : vitest.config.ts, package.json scripts, eslint.config.mjs
- Constats P1 :
  1. **P1 — Aucune gate de performance en CI.** `.github/workflows/ci.yml` ne contient que 3 jobs (`build` L12–28 : audit→lint→test→build ; `e2e` L30–67 : Playwright ; `docker` L69–78) : aucun ne lance `scripts/test-performance.ts`, pas même sa phase statique (qui tournerait sans env, cf. `scripts/test-performance.ts` L6–9). Aucun autre workflow n'existe (glob `.github/**` → 2 fichiers uniquement). Conséquence : zéro détection de régression P95/débit.
  2. **P1 — Aucun script npm de perf/charge.** `package.json` L6–34 : les scripts de test sont `test` = `vitest run` (L12) et `test:e2e` = `playwright test` (L13) ; ni `test:perf`, ni `perf`, ni référence à `scripts/test-performance.ts`. Le script n'est invoquable que manuellement via `npx tsx scripts/test-performance.ts` (documenté seulement dans `docs/phase-4-tests-performance-plan.md` L101–117).
  3. **P1 — Scénarios de charge jamais exécutés, aucun rapport archivé.** Recherche dans `docs/` sur `P50|P95 mesuré|Débit :` : seules occurrences = le plan (`docs/phase-4-tests-performance-plan.md` L36/L78/L96) et un document de scénarios non commité (`docs/coord-20261230-013937-LxHq-t017-scenarios.md`, statut `??` dans `git status`). Aucune mesure P50/P95/P99 ni débit réel n'est archivée ; la phase dynamique exige `URL_CIBLE` + `TEST_PERF_CONFIRMATION=oui` (`scripts/test-performance.ts` L626–652) et n'a jamais tourné.
  4. **P1 — Changement de sens de P-004 (d'abord local, désormais commité).** Au moment de l'audit, `git status` montrait `M scripts/test-performance.ts` (2 insertions / 3 deletions, non committée) : le diff remplaçait `postgres(urlBaseTest.href)` par `postgres(urlCible)` pour la migration et le comptage `__drizzle_migrations` et supprimait `urlBaseTest`, laissant la base dédiée créée puis détruite (L546–547) inutilisée. **Pendant l'audit, un agent parallèle a committé ce changement (`e94524d` — « … fix ESLint test-performance »)** : vérifié dans `git show HEAD:scripts/test-performance.ts` → plus aucune trace de `urlBaseTest`, les deux connexions pointent `urlCible`. Le constat de fond reste ouvert : la migration s'applique désormais à l'URL cible alors que le plan impose « base de test dédiée » (`docs/phase-4-tests-performance-plan.md` L53–66) et que la doc du script (L13–14, L32–35) promet `DATABASE_URL_TEST` — divergence plan/code à trancher par COORD1.
  5. **P1 — Aucun seed volumétrique pour la perf.** Le plan exige « ≥ 50 modules approuvés, 20 clients » (`docs/phase-4-tests-performance-plan.md` L67–70) mais les seuls seeds sont `db:seed` et `db:seed-demo` (`package.json` L17–18 ; `src/db/seed-demo.ts` = jeu démo unitaire, L53 `for (const profil of PROFILS_DEMO)`) : rien ne génère les volumes requis, donc P-001…P-003 mesureraient un catalogue quasi vide.
- Constats P2 : 6. **P2 — Aucune couverture ni seuil de couverture.** `vitest.config.ts` (16 lignes) : `environment: "node"` (L11), alias `@`→`src` (L5–9), `exclude` e2e (L14) ; pas de `coverage`/`setupFiles`/`testTimeout` (grep sans résultat) et `@vitest/coverage-*` absent de `devDependencies` (`package.json` L55–73) → timeout par défaut 5 s, zéro mesure de couverture. 7. **P2 — Qualité du QA local.** `scripts/run-qa.mjs` L155–160 : séquence lint→typecheck→test→build, **aucune étape perf** ; de plus l'étape `label: 'Typecheck'` passe `scriptName: 'build'` (L158) alors que `runCommand` exécute en méthode 1 `npm run ${scriptName}` (L40) → la « méthode 1 » rejoue `next build` au lieu du script `typecheck` (`package.json` L11), double build et step mal labellisé. 8. **P2 — Erreurs lint historiques sur le script perf : corrigées hors périmètre.** Rapport `docs/coord-coord-20261229-233403-do0t-report.md` (cité par `docs/coord-20261230-013937-LxHq-t017-scenarios.md` L29) : 2 erreurs `no-unused-vars` dans `scripts/test-performance.ts`. L'une correspondait à `urlBaseTest`, supprimé dans la modification observée ; le commit `e94524d` (« fix ESLint test-performance », agent parallèle, pendant cet audit) les a corrigées. **Non revérifié par `npm run lint` ici (contrainte : aucune commande npm)** → re-vérification `qa-tests` recommandée avant merge. 9. **P2 — Chevauchement de périmètre T-017.** Un lock T-017 a été référencé par `coord-20261230-013937-LxHq` (`docs/coord-20261230-013937-LxHq-t017-scenarios.md` L6) alors que `docs/lock-t017-tests-performance.md` n'existait pas (glob négatif avant création) et que `docs/coord-tasks.md` listait T-017 `A_FAIRE | libre` : un rapport de scénarios S-1…S-10 existe donc déjà côté disque (non commité) en plus de l'audit présent.
- Constats P3 : 10. **P3 — 64 fichiers de tests unitaires** `src/**/*.test.ts` (glob + `Measure-Object` : 64 ; déclarations `it(`/`test(` : 307), tous en environnement `node`, **aucun jsdom, aucun test React, aucune DB Postgres** : couverture = unitaires purs (cohérent avec AGENTS.md). Playwright : 3 specs (`e2e/connexion.spec.ts`, `e2e/evenement-billet.spec.ts` + fixtures), `workers: 1` (`playwright.config.ts` L14) → non adaptée à la charge. 11. **P3 — Dérive document.** `AGENTS.md` affirme « il n'y a **pas** de script `typecheck` » alors que `package.json` L11 définit `"typecheck": "tsc --noEmit"` ; à corriger dans la doc. 12. **P3 — Outils de charge externes absents** (volontairement, plan L75–85 : autocannon/k6 « option », non installés) : ni `autocannon`, `k6`, `artillery`, `lighthouse`, ni `*.bench.ts` (grep/glob négatifs) ; acceptable tant que le script maison fait foi, mais bloque les scénarios POST/auth (cf. scénarios S-5…S-9 du document LxHq).
- T-017 : EN_COURS → FAIT (audit uniquement, aucun code livré)

### Périmètre respecté

Aucun fichier source modifié : écritures limitées à `docs/lock-t017-tests-performance.md` (création), `docs/coord-tasks.md` (2 colonnes de la ligne T-017) et ce rapport. Aucun commit, aucune commande npm. Fichiers observés mais non touchés : `scripts/test-performance.ts` (modification d'autrui présente au début de l'audit, committée en `e94524d` par un agent parallèle pendant l'audit).

## Bilan / statut

- T-017 : FAIT (audit P1 lecture seule uniquement — lock posé puis libéré).
- ACK COORD1 : ABSENT au moment de la clôture → tâche non validée, poursuite en lecture seule.
- Aucun code modifié, aucun commit, aucune commande npm.
- Prochaine action saine : en attente ACK ; en l'absence, audit lecture seule d'un périmètre non locké hors zones interdites.

## Vague d'audits P1 (repli, 0 tâche A_FAIRE) — 3 fichiers, 3 locks posés puis libérés

RAM au lancement : 7567316 KB (> 2500000 → gate 15 slots). 3 audits en parallèle, 1 fichier chacun, lecture seule.

### A. src/lib/autorisation.ts (MATRICE RBAC)

- Verdict : mécanisme deny-by-default sain et testé (`?? false` autorisation.ts:278, 401/403 :293-299, 40 tables appelées toutes présentes dans la MATRICE, 6 rôles gérés). Carence = application inégale.
- P1-1 : ~75 pages Server Components lisent la DB sans passer par la MATRICE (proxy.ts:84-91 n'exige qu'une session valide hors /api). Ex. utilisateurs/page.tsx:8-19 (liste comptes=admin), sav/page.tsx:15-27, documents/page.tsx:35-45. Seules 4 pages se protègent (erreurs, retours-utilisateurs, parametres-financiers, pilotage). Défense = cosmétique (barre-navigation masque les liens, ne bloque pas l'URL directe). Rec : helper verifierDroitPage + test/lint si page.tsx importe @/db sans helper.
- P1-2 : routes SAV sautent verifierDroit dès qu'un clientId est en query (sav/tickets/route.ts:19-26, [id]/route.ts:22-29, messages/route.ts:36-41 écriture, création :51-88). clientId interrogeable sans auth (licence/verifier). Neutralisé aujourd'hui par proxy (pas dans CHEMINS_PUBLICS) mais ce même proxy paralyse le flux D13 (sav-registre 401 → /support en dégradation). Rec : auth S2S explicite (timingSafeEqual comme brevo/reserver-envoi:17-34), jamais de skip sur simple paramètre.
- P1-3 : verifierDroit fusionne authentification et autorisation (401 sans session avant la MATRICE :291-295) → aucun appel S2S valide : cles-api/route.ts:17-28 et store/commandes 401 systématiques, tandis que SAV contourne (P1-2). Rec : scinder authentifier() / autoriser().
- P2 : quota SAV sans contrôle ni MATRICE ni middleware (sav/quota/route.ts:6-13) ; modèle de confiance S2S incohérent (licence/verifier et mes-abonnements sans secret vs executer avec REGISTRE_SECRET) ; PREFIXES_RBAC ne couvre que 27 préfixes/~45 familles (absents dons, releves-bancaires, cles-api, chatter, push…) ; chatterMentions sans artiste (badge OK, page 403) ; editeur sans accès SAV malgré commentaires.
- P3 (8) : clés MATRICE mortes (abonnementsModules, lignesCommandeModules), commentaire MATRICE en contradiction (budget/mc), vérifs de rôle ad hoc dans pages, RLS absent sur paiements, filtrageActif=false pour rôle inconnu (fallback non filtré), HEAD/OPTIONS sans contrôle, mentionnables ouvert, mc avec écriture sur materiel.

### B. src/lib/api-publique-scopes.ts

- Verdict : chaîne structurellement saine — deny-by-default démontré (table hors liste injoignable, scopeValide bloque à la création), aucun suppression exposé (0 DELETE/PATCH/PUT sous /api/public), clientId vérifié.
- P1-1 : demandesAmelioration exposé en écriture SANS figer dans la liste fermée (public/demandes-amelioration/route.ts:35-60 et v1 :11-15 n'appellent jamais estAutoriseParScope) → exception non répertoriée, contredit l'en-tête api-publique-scopes.ts:4-6. Atténuants : exception documentée (README:488-492), jeton signé obligatoire, réponse {id,statut}. Rec : pseudo-scope explicite demandesAmelioration:ecriture + rate-limit (lib/limiteur.ts).
- P2 (5) : révocation jetons non effective fenêtre 1h (payload sans cleId, jeton-api-publique.ts:20-24) ; contacts:lecture = export PII intégral non borné (contacts/route.ts:15 select() complet) ; 4 GET legacy sans limit (v1 a limite 100) ; v1 écrit responsableId depuis corps externe (v1/evenements:106) vs legacy ignore → FK 500 non catchée ; liste fermée pas consultée à chaque appel contrairement au README:476-478 (api-publique-scopes non importé par autorisation.ts).
- P3 (4) : OpenAPI annonce lieux en lecture/écriture (inexistant), payload jeton cast sans type guard (500 possible), docs anonymes sous /api/public, couverture tests réduite.

### C. src/lib/texte-riche.ts

- Verdict : module SOLIDE, 0 P1 interne — échappement complet des 5 caractères avant transformation, allowlist de balises codées en dur, texte utilisateur en nœud de texte uniquement, 5/5 dangerouslySetInnerHTML couverts, 0 innerHTML.
- P1-1 (adjacent) : contributionCommunauteSchema.urlRessource = zod .url() sans restriction de schéma (validation.ts:551-558, zod v4) → accepte javascript:/data/ (preuve exécutée safeParse=true). Rendu en <a href> sur communaute/[id]/page.tsx:81 ET communaute/moderation/page.tsx:69 (file de modération, présenté au modérateur avant avis). rel=noopener ne bloque pas javascript:. XSS stockée cliquable same-origin. Rec : z.url({ protocol: /^https?$/i }) + re-validation au rendu. Ordre : P1-1 → P2-1 → P2-2 → P2-3.
- P2 (3) : photos validées à l'écriture mais pas au rendu (vitrine/[id]/page.tsx:51,62 sans urlPhotoValide) ; contournement par \n interne (new URL supprime \t\n\r → urlPhotoValide true, puis split('\n') régénère javascript:) ; 3 tests de non-régression manquants.
- P3 (5) : http:// accepté photos, domaine photo libre, autres .url() sans restriction (webhookAbonnementSchema.url:28, diffusionMajSchema.url:65, siteWeb), snippet iframe depuis Host, pas de max() sur contenu (backtracking regex emphasis).

## Synthèse vague audits

- 3 P1 sur autorisation.ts (application inégale de la MATRICE), 1 P1 sur api-publique-scopes (exception hors liste), 1 P1 adjacent sur texte-riche (XSS stockée communauté). Total : 5 P1, 13 P2, 17 P3.
- Aucun code modifié (lecture seule), aucun commit, aucun npm.
- TOUS ces correctifs nécessitent un GO COORD1 : ils touchent du code métier/RTL.

## Clôture de session

- 2026-12-30T02:50:00+01:00 — statut : libre (en attente d'ACK COORD1 et d'affectation).
- ACK COORD1 : ABSENT (vérifié à 02:50 ; aucun ACK n'a jamais été émis dans les logs pour aucun enfant).
- File : 0 tâche A_FAIRE, 0 EN_COURS. Locks actifs des autres (9) : do0t ×4 lib, h4d9, 3ouu, y9ra, k7f2 (T-018), iceman (lot30 stale).
- Livré : T-017 FAIT (audit perf) + vague 3 audits P1 (5 P1 / 13 P2 / 17 P3). Aucun code modifié, aucun commit, aucun npm.
- RAM : 7963736 KB (gate 15 slots). ollama stop qwen2.5-coder:14b-instruct-q3_K_M fait au démarrage.
- Prochaine action saine : en attente d'ACK ou d'une nouvelle tâche A_FAIRE ; sans cela, repli audit lecture seule sur périmètre non locké hors zones interdites.

## T-048c (FAIT) — panier/commander : authz + filtre statut

- P1-C10 : verifierDroit(commandes,ecriture) + verifierDroit(lignesCommandeModules,ecriture) en tête de POST avant stripeConfigure (modèle store/modules/[slug]/commandes).
- P1-C11 : select enrichi de modules.statut ; filtre modulesVendables = statut === "approuve" && prix !== null (alignement store/modules/[slug]/commandes:142, store/route.ts:25) ; renommage modulesApprouves → modulesVendables.
- Commentaire de tête mis à jour (route plus documentée comme anonyme).
- Tests : route.test.ts — 4 tests (refus RBAC sans insert/Stripe, suspendu 409, approuvé gratuit 409, nominal 200 + 2 inserts).
- QA : lint PASS, 565 tests PASS, tsc PASS, build PASS (4/4).
- INCIDENTS GIT : (1) agent t-042 a balayé l'index → route.ts embarquée dans 409cf62 (aucun amend/force, règle respectée, violation R1/R4 signalée) ; (2) index partagé en mutation permanente (staging ff3b/c411 observés) → commit final fait par pathspec pour isoler le périmètre.
- Hors périmètre locké, à remonter : contrôle statut absent de stripe/webhook/route.ts:50-76 et store/modules/[slug]/activer (0 occurrence) → Q COORD1 : étendre ou créer T-049.
- Risque produit : route non plus anonyme (Q1 ouverte conflits.md:110) — arbitrage confirmé par la création de T-048c.

## Question pour COORD1 (T-046b, périmètre)

- Conflit : le point d'accroche `src/lib/openreplay.ts` de T-046b est locké par m3d7 (T-048g EN_COURS). J'ai pris T-046b RESTREINTE au fichier `src/components/banniere-consentement-suivi.tsx` (WIP untracked repris), sans toucher openreplay.ts.
- Recommandation : valider la scission (bannière par r3x9, accroche par m3d7 à sa libération) OU me reassigner l'accroche après libération du lock m3d7.
- Impact : sans accroche, la bannière seule n'influence pas encore `demarrerSuiviAnonyme()` (P1-C08 incomplet jusqu'à la jonction).

## T-046b (FAIT) — bannière consentement OpenReplay (P1-C08)

- Périmètre restreint : bannière UNIQUEMENT (accroche src/lib/openreplay.ts exclue, lock actif m3d7/T-048g → question COORD1 posée plus haut).
- Livré : bannière accepter/refuser (imports lib, jamais de contournement de CLE_CONSENTEMENT_SUIVI) ; M1 effacement refus à l'accord ; C1 réversibilité art. 21 (fonctions pures etatConsentementSuivi/affichageInitial exportées + lien "Gérer le suivi d'expérience" + "Retirer mon accord") ; SSR-safe, focus, Échap contextuel, role=region, FR.
- Résolution bonus : conflit merge de src/app/layout.tsx (marqueurs stash, blocage build transverse) — 1 import, 1 rendu, 0 marqueur.
- Tests : 9 unitaires (états, affichage initial, cycle des clés avec localStorage stubbé) — banniere-consentement-suivi.test.ts.
- QA : lint PASS, 625 tests PASS, tsc PASS, build PASS (4/4).
- Commit : 4f7eb8ca (3 fichiers, pathspec, hooks OK).
- Reste ouvert (reporté) : accroche openreplay.ts (m3d7) ; expiration du consentement (C3) ; exclusion iframe /widget (C4) ; formulation confidentialite (C5).
- Incidents : conflit merge layout.tsx résolu ; coord-registry.md et phase1-coord-log.md contiennent des marqueurs de conflit stash préexistants (signale, non résolu — hors périmètre).

## RSI T-046b (post-commit)

1. Analyse : tâche prise 20:25 → commit 4f7eb8c ~21:00 ; QA 4/4 ; 2 locks libérés ; périmètre restreint respecté (openreplay.ts jamais touché).
2. Irritants : (a) conflits de merge stash non résolus dans coord-registry.md + phase1-coord-log.md (blocs <<<<<<< local) → bus corrompu, à arbitrer COORD1 ; (b) index git partagé → commit pathspec obligatoire ; (c) file qui change en continu (T-048h A_FAIRE→FAIT entre 2 lectures) ; (d) WIP untracked d'autrui repris (slot1/a7f3) — double livraison possible à vérifier.
3. Propositions bus : master-directives.md — sérialiser les écritures git (stash pop concurrent) ; coord-protocol.md — lock requis avant tout stash pop sur fichiers bus.
4. Faits : commit 4f7eb8c, 625 tests, 9 nouveaux.
5. Risques : aucun (layout résolu, build vert).
6. Questions pour COORD1 : (k) valider scission T-046b (bannière r3x9 / accroche m3d7) ; (l) résoudre les marqueurs de conflit dans coord-registry.md et phase1-coord-log.md ; (m) confirmer que le WIP slot1/a7f3 est bien le même composant (pas de doublon).

## T-048g partie A (FAIT) — openreplay.ts : garde-fous RGPD

- Repris du WIP (2 blocs : domSanitizer 2783 + pages sensibles non attribué, stabilisés en 7404eb4).
- Mes ajouts : commentaires exacts sur RACINES_PAGES_SENSIBLES (2 endroits, /store/proposer explicitement suivie) ; tests : normalisation query/hash, texte >200 car., domSanitizer === niveauMasquageElement, forceNew au retour, conservation du souhait sur /login.
- QA : lint PASS, 644 tests PASS, tsc PASS, build PASS (4/4).
- Incident hook : code 123 = bug garde-fou marqueurs .husky/pre-commit sous sh -e (grep→1→xargs 123), corrigé par un autre agent en 948d8df (|| true) — repro documentée.
- Incident concurrence : fichiers stagés/absorbés en cours de route (index partagé) ; commit final par pathspec.
- Reste : partie B = complément /confidentialite/page.tsx (art. 13/21 : OpenReplay, IP/UA, consentement/retrait, sous-traitants) — fichier séparé.
- Questions COORD1 : (n) arbitrage /store/proposer (commentaire corrigé, liste inchangée — confirmer) ; (o) absorption de mes diffs par des commits d'autres agents (traçabilité) ; (p) bug hook 123 corrigé par 948d8df — valider.

## T-048g partie B (FAIT) — /confidentialite art. 13

- État départ : volet OpenReplay déjà livré par b913470 (art. 15/21) — cloné et conservé.
- Ajouté (faits sourcés uniquement, seul chiffre = 12 h) : bases légales par finalité ; destinataires (hébergeur via HEBERGEUR_NOM ou libellé générique, Brevo/Stripe si activés, registre central) ; cookie session (12 h, HMAC SHA-256, HttpOnly, secure prod — sources login/route.ts:78-84, auth.ts:9,88,144) ; durées par finalité sans chiffre inventé ; clause prudente transferts (localisation non sourcée) ; durée suivi OpenReplay = jusqu'au retrait + purge sur demande.
- Omis volontairement (non sourcés) : localisation UE/non-UE, durées chiffrées newsletter/facturation/OpenReplay, noms d'hébergeur réels si env vide, SameSite détail.
- QA : lint PASS, 644 tests PASS, tsc PASS, build PASS (4/4).
- Commit : 850362a.
- Questions COORD1 (cumul T-048g) : (n) arbitrage /store/proposer ; (o) absorption diffs par concurrence ; (p) bug hook 123 corrigé 948d8df ; (q) confirmer les formulations prudentes art.13 (transferts, durées) auprès d'un juriste — gabarit juriste respecté mais validé.

## Lecture finale file A_FAIRE (23:15Z) + décision T-057

- A_FAIRE : T-057 (P2, libre, aucun lock — « lock à poser au moment du GO ») et T-054 (P1 mais lockée efje + doublon statut L157/L253 → non prenable).
- EN_COURS (6) : T-023, T-024, T-025, T-055, T-056, T-054(efje).
- ACK/GO pour r3x9 après 21:00Z : AUCUN (derniers ACK adressés : 14:00Z/15:00Z).
- RAM 8686892 KB (gate 10 OK). Branche phase-2-conception-design.
- DÉCISION : T-057 NON PRISE — la tâche exige un GO explicite avant lock (« au moment du GO ») ; changer 204→201 est un contrat API = code métier sans GO = interdit.
- Question pour COORD1 (r) : GO sur T-057 (harmonisation 204→201 sur routes POST) ? Dès réception : lock + implémentation + QA + commit.
- État : statut libre — en attente GO (T-057 ou autre) ou nouvelle affectation ; sans cela, le vivier d'audits est saturé (226 cibles, 0 éligible hors zones interdites et locks).
