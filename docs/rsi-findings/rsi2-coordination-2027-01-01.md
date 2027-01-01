# RSI ② — Coordination MidasERP (2027-01-01)

**Auteur :** sous-agent devops-sec (iceman-free, modèle effectif)  
**Périmètre :** coordination (bus/protocole/scripts/daemons/locks/traçabilité) — **lecture seule + correctifs config/script limités**. Aucun `src/**`, `drizzle/**`, `.github/**`, `package*.json`.  
**Branche :** `main` (R8).  
**R19 :** `docs/rsi-recherches/10-rsi2-coordination.md` (3 axes × 5 URLs + synthèses).  

## Scores (R18 — validation uniquement à 100 %)

| Axe | Brut | Autonome (dénominateur exclut items opérateur) | Commentaire |
|---|---:|---:|---|
| Technique (scripts coord) | 72 % | 72 % | 3 correctifs appliqués (voir §Correctifs) ; restent incohérences parser/doctor/ack vs format réel, health non probant, clean-locks hors périmètre locks md. |
| Coordination (protocole/bus/traçabilité) | 68 % | 78 % | Protocole §11 R23/R24 riche, mais bus réel incohérent/corrompu (NUL/UTF-16 tail), incidents modèles du jour absents du log, performatives mixtes, registry/status mojbake. Items opérateur exclus : décision runtime Node v26, purge/destruction log corrompu, arbitrage modèle provider. |
| Livrabilité (preuves/push/traçabilité) | 60 % | 75 % | docs RSI2 produites ; push à effectuer (hash post-push vérifié en §Preuves). Log incidents manquants → append effectué. |

**Score global brut : 67 % — NON VALIDÉ (R18 < 100 %).**  
**Score global autonome : 75 % — NON VALIDÉ (R18 < 100 %).**  
Items exclus du dénominateur autonome (opérateur/human-in-the-loop) : runtime Node v26 / timers (décision archi), remédiation destructive du log NUL (risque perte historique), choix/quotas providers modèles, nettoyage root junk (`.rsi-debug*`, `check-*`, `remove-bom.ps1` — hors périmètre RSI2).

## OBSERVE (faits)

- Git : `main...origin/main` synchronisé au départ (`7f6de7c`). Working tree sale (modifiés : coord-status/registry/phase1-coord-log/rsi-* ; nombreux untracked hors périmètre). Aucun stash touché.
- Daemons (logiques) : **1 automation + 1 polling** détectés (6 process node/npx/tsx) — conforme.
- Locks : **0** fichier `docs/lock-*.md`.
- Stashes : **6** (`stash@{0..5}`) — mission attendait 5 (écart mineur, aucun touché).
- Bus `phase1-coord-log.md` : 1428 lignes, **237984 bytes, 7825 NUL bytes** (tail corrompue UTF-16LE interlacée) — autres bus sans NUL.
- Registry : entrées mixtes (format tableau + ligne `COORD-A4|...` non tabulaire) ; mojibake.
- `coord-status.md` : total 38 / A_FAIRE 0 / FAIT 36 / ANNULE 1 (parser sous-compte vs `coord-tasks.md` réel qui contient A_FAIRE ex. T-082) — parser cassé.
- Scripts coord : aucun TODO/FIXME. Mais incohérences réelles (voir findings).

## ANALYZE — Findings (numérotés)

### F-001 (P1, coordination/traçabilité) — Incidents modèles du jour absents du log
- **Constat :** aucune ligne `contributor-free retiré/timeouts`, `flint quota épuisé`, `Nemotron 429 ×3`, `iceman-free validé` dans `phase1-coord-log.md` (grep). Le contexte existe partiellement dans `master-directives.md` (section exemption modèle, lignes ~139-150) mais incomplet (pas de flint quota épuisé 1h, pas de Nemotron 429 ×3, pas de validation iceman-free).
- **Impact :** traçabilité R23/R24 incomplète ; reprise/diagnostic impossible depuis le bus seul.
- **Correctif appliqué :** append d’une entrée d’incident normalisée au log (bus append autorisé) + addendum `master-directives.md`. **Statut : corrigé (trace).**

### F-002 (P1, données bus) — Corruption NUL/UTF-16 du `phase1-coord-log.md`
- **Constat :** 7825 octets NUL, tail en UTF-16LE interlacé (lignes B4/L2-F1/B7/DEVOPS-SEC illisibles/mélangées). Seul fichier bus corrompu.
- **Impact :** parsing/outillage/lecture humaine dégradés ; risque de perte d’info.
- **Correctif :** **AUCUN destructif** (interdit). Constat + recommandation. **Statut : PENDING (opérateur/architecture de remédiation).**

### F-003 (P1, script/config) — `coord-git.ts` pousse par défaut sur `phase-2-conception-design`
- **Constat :** `gitPush()`/`gitFullCycle()` default `phase-2-conception-design` alors que R8 = `main` autorisé.
- **Impact :** push accidentel sur mauvaise branche / divergence.
- **Correctif appliqué :** défaut basculé sur `main`. **Statut : corrigé.**

### F-004 (P2, script/cohérence) — `coord-health.ts` prétend vérifier les timers daemon (faux positif)
- **Constat :** `checkDaemonTimers()` renvoie `ok:true` statique « Patterns ... vérifiés » alors que `coord-polling.ts` est volontairement **ref** (sans unref) et `coord-automation.ts` mixe unref+setInterval keepalive.
- **Impact :** faux sentiment de santé ; masque dérive réelle Node v26 timers.
- **Correctif appliqué :** message rendu honnête (non vérifié statiquement, patterns mixtes). **Statut : corrigé (constat honnête).**

### F-005 (P2, script) — `coord-responder.ts` en CJS (`require.main`) + mojibake
- **Constat :** `require.main === module` (CJS) dans repo ESM/tsx ; mojibake ; projet non renseigné.
- **Impact :** exécution directe incohérente ; dette hygiène.
- **Correctif appliqué :** réécriture ESM (`import.meta.url`) + UTF-8 propre. **Statut : corrigé.**

### F-006 (P2, protocole/outillage) — `coord-doctor.ts` désaligné du format réel du bus
- **Constat :** attend lignes `|` + 5/6 colonnes + types limités (`CONNECT/TASK/...`) et registry 7 colonnes / ID `coord-YYYYMMDDTHHMMSSZ-xxxxxx`. Réalité : log mixte (`[ETAT ...]` sans `|` initial, lignes libres, corruption NUL) ; registry contient `COORD-A4|...` et IDs non conformes. `coord-ack.ts` ne gère que `CONNECT`.
- **Impact :** doctor/ack inutilisables comme garde-fou réel ; bruit/faux négatifs.
- **Correctif :** non appliqué (risque de casser un usage existant). **Statut : PENDING.**

### F-007 (P2, observabilité) — `coord-status.ts` sous-compte les tâches
- **Constat :** parse la première table puis `break` au premier non-`|` ; rapporte 38 total / 0 A_FAIRE alors que `coord-tasks.md` contient des `A_FAIRE` (ex. T-082) et bien plus d’entrées.
- **Impact :** pilotage faussé.
- **Correctif :** non appliqué. **Statut : PENDING.**

### F-008 (P2, cohérence protocole) — Performatives R24 non outillées
- **Constat :** §11 définit `[ORDRE]/[ACCUSÉ]/[ETAT]/[PREUVE]/[ETAT-BLOQUE]/[ETAT-FIN]` mais aucun script ne valide/route ces performatives (ack ne traite que CONNECT). Log réel mélange formats historiques.
- **Impact :** R24 non vérifiable automatiquement.
- **Statut : PENDING (architecture outillage).**

### F-009 (P3, hygiène) — Mojibake résiduel généralisé dans docs coordination/scripts
- **Constat :** mojibake visible (`Ac`, `A`, `�?"`, séquences) dans master-directives, coord-bootstrap, coord-prompts-sous-agents, coord-status, registry, scripts (coord-io/ack/doctor/status/health/git/automation/polling/clean-locks).
- **Impact :** lisibilité, parsing fragile, risque d’édition destructrice.
- **Correctif :** corrections ciblées limitées (responder/health). Pas de réécriture massive (risque). **Statut : PENDING (chantier contrôlé).**

### F-010 (P3, runtime) — Stashes = 6 vs 5 attendus
- **Constat :** 6 stashes présents (`stash@{0..5}`), mission indiquait 5. Aucun touché.
- **Impact :** écart de constat mineur.
- **Statut : constat.**

### F-011 (P2, traçabilité R23/R24) — Marqueurs incidents demandés absents du log
- **Constat :** `interrompu`, `CLOSED`, `ultimatum`, `BOM` (comme incident tracé) absents en tant qu’événements explicites ; B6 absent. Les IDs B1/B2/B4/B5/B7 existent mais sans statut « interrompu-CLOSED » normalisé.
- **Impact :** impossible de prouver la fermeture des incidents par le log seul.
- **Correctif appliqué :** append d’une ligne de synthèse incidents (traçabilité) référençant le présent audit. **Statut : partiellement corrigé (trace ajoutée, vérité terrain à confirmer par COORD1).**

### F-012 (P3, config) — `coord-automation.ts` keepalive `setInterval(() => {}, 1000)`
- **Constat :** keepalive permanent en plus des timers ; mélange avec `poll()` (ref) et `runDaemon()` (unref). Fonctionnel mais confus.
- **Impact :** dette technique / diagnostic Node v26 plus difficile.
- **Statut : PENDING.**

## Correctifs appliqués (autorisés)

| Fichier | Type | Détail |
|---|---|---|
| `scripts/coord-git.ts` | config/script | Défaut branche `phase-2-conception-design` → `main` (alignement R8). |
| `scripts/coord-health.ts` | script | Check `daemon-timers` rendu honnête (plus de faux “vérifié”). |
| `scripts/coord-responder.ts` | script | Réécriture ESM + suppression mojibake + projet nommé. |
| `docs/master-directives.md` | regle/doc | Addendum incidents modèles du jour + chaîne officielle + leçon model explicite. |
| `docs/phase1-coord-log.md` | bus (append) | Entrée traçabilité RSI2 + incidents modèles (append-only, pas de réécriture). |

## PENDING (non appliqué)

- F-002 : remédiation corruption NUL log (destructif/risqué) — **opérateur**.
- F-006/F-007/F-008 : réalignement doctor/ack/status sur format §11 — chantier script+protocole (risque régression). 
- F-009 : démojibake massif docs/scripts — chantier contrôlé.
- F-012 : simplification keepalive timers.
- Runtime Node v26 / policy timers daemons — **opérateur/architecture** (déjà en pending approvals historique).

## VERIFY

- Fichiers modifiés limités au périmètre autorisé.
- Pas de `src/**`, pas de `drizzle/**`, pas de `.github/**`, pas de `package*.json`, pas de `ledger.ts/prorata.ts`.
- Aucun stash/checkout/reset/--force/pull.
- Push à réaliser sur `main` (commit ciblé) puis vérification hash `git log origin/main --oneline -1`.

## Preuves (à compléter après push)

- Commit : (voir rapport final)
- `git log origin/main --oneline -1` : (voir rapport final)
- JSONL : `docs/rsi-history.md` ligne `RSI2-coordination-2027-01-01` ajoutée.
- Recherche R19 : `docs/rsi-recherches/10-rsi2-coordination.md`.
