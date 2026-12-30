# Rapport — T-046b (P1-C08) — Composant de consentement au suivi OpenReplay

- **Horodatage ISO UTC** : 2026-12-30T20:05:29Z
- **Agent** : slot 1/10 vague 1 — coordinateur COORD2 `coord-20261230-194902-a7f3`
- **Branche** : `phase-2-conception-design` (inchangée, aucune commande git d'écriture)
- **Statut** : **PRÊT À COMMIT**

---

## 1. Fichiers touchés

| Fichier                                          | Action                                                                                                                                                                                                      |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/components/banniere-consentement-suivi.tsx` | **Aucune modification** — WIP repris, relu, jugé conforme P1-C08 → conservé tel quel (« WIP conforme conservé tel quel », cf. `docs/lock-t046b-consentement-suivi.md`)                                      |
| `src/app/layout.tsx`                             | **ÉDITÉ** (verrou scan `docs/lock-*.md` : **aucun lock actif** ne couvre ce fichier — `lock-t046b-audit-recon.md` et `lock-t046a-bouton-deconnexion.md` sont `libéré` / le déclarent hors périmètre T-046b) |

Aucun autre fichier source modifié. Aucun fichier de bus modifié. `src/lib/openreplay.ts` **non lu pour modification, non édité** (lock `docs/lock-t048g-openreplay.md`, owner m3d7, statut `locké` → respecté).

## 2. Diff résumé

**`src/app/layout.tsx`** (2 ajouts, 0 suppression) :

1. import `BanniereConsentementSuivi` depuis `@/components/banniere-consentement-suivi` ;
2. rendu `<BanniereConsentementSuivi />` en fin de `<body>`, **hors condition de session** (donc visible aussi sur les pages publiques `/login`, `/vitrine*`, `/repondre/[id]`, `/widget`, `/store/proposer`…), avec commentaire explicatif P1-C08.

**Constat à l'origine du montage** : le composant existait mais était **orphelin** — grep `src/` = 0 import hors son propre fichier, alors que l'audit `docs/coord-t046b-audit-report.md:51,64` affirmait un montage `layout.tsx:4,68` (état obsolète ou revert par merge `1987bdf`). Sans montage, aucun choix n'était jamais recueilli → P1-C08 non livré malgré le WIP conforme.

## 3. Verdict conformité P1-C08

**CONFORME (après montage)** — les 4 exigences :

1. **Accord/retrait avant tout démarrage** : `accorderConsentementSuivi()` / `retirerConsentementSuivi()` sont les seuls points d'entrée du composant (`accepter()` ligne 67, `refuser()` ligne 72) ; la clé `CLE_CONSENTEMENT_SUIVI` n'est jamais contournée (commenté lignes 25-30). Côté lib (lecture seule, constats audit + tests), double barrière gate `demarrerSuiviAnonyme()` : `openreplay.ts:320` et `assurerTracker()` `:235` → **fail-closed** : sans consentement, rien ne démarre, y compris `/login:17` et `/store/proposer:27` (seuls 2 appels publics de `demarrerSuiviAnonyme`).
2. **Accepter / Refuser** : les deux boutons + raccourci Échap = refuser (défaut sûr) + focus clavier sur la région (lignes 52-79, 114-137).
3. **Persistance du choix** : acceptation via la lib (`localStorage` clé `midas:suivi-ux-consentement`) ; refus mémorisé sous clé locale dédiée `midas:suivi-ux-consentement-refus` (lignes 31, 71-79) pour ne pas re-demander à chaque chargement ; SSR-safe (aucune lecture au rendu serveur, aucun flash).
4. **Couverture pages publiques** : bannière montée dans le layout racine **sans condition de session** ; aucun layout imbriqué sur les routes publiques (vérifié glob) → couverture totale.

## 4. Résultats QA (Windows : `npm.cmd` / `npx.cmd`)

| #   | Commande                                                                       | Résultat                                                                                                                   |
| --- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| 1   | `npm.cmd run lint`                                                             | **OK** (0 erreur)                                                                                                          |
| 2   | `npx.cmd vitest run src/components/banniere-consentement-suivi.test.ts`        | **NON APPLICABLE** — ce fichier de test n'existe pas ; consignement respecté : aucun nouveau test créé ici (signalé en §5) |
| 2'  | `npx.cmd vitest run src/lib/openreplay.test.ts` (bonus, valide la chaîne gate) | **OK** — 12/12 tests                                                                                                       |
| 3   | `npx.cmd tsc --noEmit`                                                         | **OK** (exit 0)                                                                                                            |

`npm run build` non lancé (mandat : géré par COORD2).

## 5. Points non faits + raison

1. **Pas de test dédié au composant** (`banniere-consentement-suivi.test.ts` absent) → consignement explicite « ne pas en créer ici ». Les tests du gate existent côté lib (`openreplay.test.ts:121-186`, 3 scénarios + rejouage).
2. **`src/lib/openreplay.ts` non touché** → lock `docs/lock-t048g-openreplay.md` (m3d7, `locké`) : aucune écriture, aucune lecture en vue de modification.
3. **C1 (P2, audit) — réversibilité art. 21** : pas d'UI « changer d'avis » après acceptation/refus (bannière définitivement masquée). Hors périmètre strict P1-C08 ; nécessite un arbitrage (lien dans `/confidentialite` = éventuellement périmètre T-048g).
4. **C4 (P3) — bannière dans l'iframe `/widget`** : affichée alors qu'aucun tracking n'y est initié. Non traité (P3, arbitrage UX).
5. **C5 (P3) — formulation « Aucune donnée personnelle »** : potentiellement trop forte (ingest = IP/UA) ; à apparier avec le complément `/confidentialite` → **délégation T-048g (m3d7)**.
6. **C3 (P3) — expiration/renouvellement du consentement** : non traité (P3, hors mandat).

## 6. Questions pour COORD1

1. **Accroche dans `src/lib/openreplay.ts`** : le lock T-046b d'origine mentionnait « + accroche `src/lib/openreplay.ts` ». Ce fichier est **locké par m3d7 (T-048g)** → je n'y ai rien fait. Faut-il une accroche/commentaire dans la lib, ou le câblage actuel (lib + bannière) suffit-il ? → arbitrage avec m3d7.
2. **Statut git** : `src/components/banniere-consentement-suivi.tsx` est **untracked** (`??`) et `src/app/layout.tsx` modifié non commité — confirmer l'absence de double travail avec le WIP précédent (lock libéré « QA livré, aucun code modifié ») et intégrer les deux fichiers dans le même commit.
3. **`docs/coord-tasks.md:133`** encore `A_FAIRE` (fichier de bus, je ne l'édite pas) → à passer à FAIT après commit + QA global.
4. **C1 (réversibilité P2)** : GO pour une prochaine tâche (lien de retrait) ou clore en P2 documenté ?

---

**Statut final : PRÊT À COMMIT** (lint OK, tsc OK, tests lib 12/12 OK, 0 fichier locké touché).

## 7. Concurrence détectée pendant la session (INFO pour COORD2/COORD1)

- **Scan initial** (début de session) : `docs/lock-t046b-banniere-r3x9.md` **n'existait pas** (glob `docs/lock-t046*.md` = 3 fichiers).
- **Re-scan en fin de session** : ce lock est **apparu pendant mon exécution**, owner `coord-20261230-014651-r3x9`, `statut : locké`, périmètre `src/components/banniere-consentement-suivi.tsx` **UNIQUEMENT** (début annoncé `2026-12-30T20:25:00Z`, horodatage incohérent car postérieur à mon horodatage de rapport `20:05:29Z` — probable confusion UTC/local chez r3x9).
- **Impact sur mon travail : AUCUN conflit matériel** — je n'ai **pas modifié** le composant (WIP conservé tel quel), et mon seul fichier édité, `src/app/layout.tsx`, est **hors du périmètre déclaré de r3x9** (« UNIQUEMENT » le composant) et hors de tout lock `locké` (re-vérifié : aucun `lock-*.md` actif ne couvre `layout.tsx`).
- **Risque de double travail** : r3x9 travaille sur la même tâche T-046b (composant) — COORD2 doit s'assurer que ses éventuelles retouches du composant ne cassent pas le montage effectué dans `layout.tsx` (import nom par défaut, rendu inconditionnel), et éviter un double GO/commit.
