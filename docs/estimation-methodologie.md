# Méthodologie d'estimation — MidasERP

> Référence : règle R21 (coord-protocol §9.7), migration `coord-tasks.md` 2027-01-01.  
> Sources : recherche en ligne axe 6 (Keyhole, Planning Poker, Monte Carlo #noestimates), calibration session COORD1 (vagues G1/G2/G3, H1).

---

## 1. Principes directeurs

| Principe | Description |
|----------|-------------|
| **Honnêteté > complétion forcée** | Heures réelles = « à tracer » si non mesurées, jamais inventées. |
| **Analogique d'abord** | « Good estimation starts with good records » — on rétro-estime depuis l'historique (git, rapports agents) avant de projeter. |
| **Three-point PERT = roll-up only** | Pas de PERT par tâche (effort sans précision, source Keyhole). Réservé aux agrégats (vague, release) et tâches à forte incertitude. |
| **T-shirt sizing S/M/L** | Langage commun, faible charge cognitive, calibré sur l'historique session. |
| **Traçabilité obligatoire** | Chaque estimation cite sa source (commit, rapport, session) dans `Méthode`. |

---

## 2. Échelle T-shirt (S / M / L)

| Taille | Heures agent | Critères typiques | Exemples session COORD1 |
|--------|--------------|-------------------|-------------------------|
| **S** | ≤ 2 h | Audit lecture seule 1 fichier, fix ciblé 1 fichier, doc, config, script simple | T-001, T-002, T-008, T-020, T-021, T-022, T-027, T-028, T-032, T-036, T-034 |
| **M** | 2–8 h | Audit multi-fichiers, implémentation route + tests, migration simple, script cron, fix multi-fichiers | T-004, T-007, T-009, T-011, T-012, T-013, T-014, T-016, T-017, T-018, T-026, T-029, T-030, T-031, T-033, T-035, T-037 |
| **L** | > 8 h | Feature transversale, migration complexe, multi-instance (Postgres), 10+ routes + tests, révocation jetons | T-015, T-023, T-024, T-025 |

> **Calibration session** : Vague G1 = 9 chantiers livrés en ~1 session (~8h parallélisés 10 agents) → moyenne ~0,9h/tâche mais séquentiellement S=1-2h, M=3-4h. Vague D (fix scripts) = 3 fix en ~1h → S confirmé. Vague H1 = 6 intégrations majeures (T-102→T-107) en ~2 sessions → L=10-16h confirmé.

---

## 3. Processus d'estimation

### 3.1 Pour une nouvelle tâche (A_FAIRE)

1. **Identifier le périmètre** (fichiers cibles dans `coord-tasks.md`).
2. **Chercher des analogues** dans l'historique :
   - `git log --oneline --grep="<mots-clés>" --since="2026-12-01"`
   - Rapports agents `docs/coord-*-report.md` (durées mesurées, nb commits, QA).
   - `scripts/coord-status.ts` métriques passées (vague, nb tâches, durée session).
3. **Assigner Taille (S/M/L)** selon tableau §2.
4. **Déduire Heures prévues** : S=1h, M=3h (médiane), L=12h (médiane) — ajuster ±50% selon complexité relative.
5. **Renseigner Début** = date estimée de prise en charge (basée sur vague courante + slots).
6. **Méthode** = `analogique` (défaut) ou `PERT` si incertitude forte (voir §3.3).
7. **Heures réelles** = `à tracer` (sera rempli à la clôture).
8. **ETA** = recalcul auto (somme `Heures prévues` tâches restantes dans la vague).

### 3.2 À la clôture (FAIT / ANNULE)

1. **Mesurer le réel** : `git log --format="%h %ad %s" --date=short -- <fichiers>` → durée entre premier et dernier commit sur le périmètre.
2. **Si non traçable** (pas de commits, travail en session unique) : reporter la durée de session déclarée par l'agent (rapport) ou laisser `à tracer`.
3. **Remplir `Heures réelles`**, `Fin` (date commit/merge), `Méthode` = `analogique` (confirmé) ou `calibré-session`.
4. **Recalculer ETA** vague.

### 3.3 Cas PERT (Three-point) — roll-up uniquement

Utiliser **uniquement** pour :
- Agrégation vague/release (somme O+4M+P / 6 sur les tâches `A_FAIRE` + `EN_COURS` incertaines).
- Tâche unique à **forte incertitude** (ex. R&D, migration inédite, dépendance externe) — alors O/M/P estimés par l'owner + COORD1.

> **Ne pas faire** : PERT sur chaque tâche S/M/L (sur-estimation systématique, perte de signal).

---

## 4. Calibration historique session COORD1 (référence)

| Vague / Période | Type | Tâches | Durée session | Moyenne/tâche | Observation |
|-----------------|------|--------|---------------|---------------|-------------|
| Vague 1 (audits P1) | Audit lecture seule | 10 | ~1 session | ~1h | S confirmé (1 fichier) |
| Vague 2 (stabilisation) | Fix + audit | 12 | ~1 session | ~0,8h | Parallélisme 10 agents |
| Vague 3 (intégration) | Feature + migration | 9 | ~2 sessions | ~2h | L dominants (T-023, T-024, T-025) |
| Vague G1 (sécurité SAV) | Feature complète | 9 | ~1 session | ~0,9h | Parallélisme max, S/M |
| Vague G2 (abonnements) | Feature + cron | 6 | ~1 session | ~1,3h | M/L |
| Vague G3a (docs) | Documentation | 13 fichiers | ~1 session | ~0,5h | S pur |
| Vague H1 (RSI/qualité) | Intégration + outillage | 6 | ~2 sessions | ~2,5h | L (moteur RSI, CI, coverage) |
| Vague D (fix scripts) | Fix ciblés | 3 | ~1h | ~0,3h | S très fin |

> **Règle** : ces moyennes incluent le parallélisme (10 agents). En séquentiel, multiplier par ~3-4 pour S, ~2 pour M, ~1,5 pour L.

---

## 5. Colonnes `coord-tasks.md` — guide de remplissage

| Colonne | Format | Règle |
|---------|--------|-------|
| `Taille` | `S` \| `M` \| `L` | Selon §2, basé sur analogie. |
| `Heures prévues` | Nombre (ex. `1`, `3`, `16`, `1.5`) | Médiane de la taille ± ajustement. |
| `Heures réelles` | Nombre ou `à tracer` | Rempli à FAIT/ANNULE. `à tracer` = honnêteté. |
| `Début` | `YYYY-MM-DD` | Date estimée/réelle de démarrage (ISO). |
| `Fin` | `YYYY-MM-DD` ou `—` | Date commit/merge réel. `—` si non clôturée. |
| `ETA` | Nombre (heures) | **Calculé** : somme `Heures prévues` des tâches non-FAIT/non-ANNULE de la vague. Recalculé à chaque MAJ file. |
| `Méthode` | `analogique` \| `PERT` \| `calibré-session` | Source de l'estimation. `analogique` = défaut. |

---

## 6. Outils & automatisation

- **Parser compatible** : `scripts/coord-status.ts` lit `cells[2]` (Statut) — colonnes temporelles en fin de ligne → **zéro impact**.
- **Recalcul ETA** : script dédié futur (`scripts/coord-eta.ts` ?) ou manuel à chaque vague.
- **Dashboard** : `docs/coord-status.md` (généré par `coord-status.ts`) — ajouter section ETA vague courante.

---

## 7. Exemples concrets (extrait migration 2027-01-01)

| ID | Taille | Heures prévues | Heures réelles | Début | Fin | Méthode | Source |
|----|--------|----------------|----------------|-------|-----|---------|--------|
| T-001 | S | 1 | 1 | 2026-12-29 | 2026-12-29 | analogique | commit session 2026-12-29, audit 1 fichier |
| T-007 | M | 4 | 4 | 2026-12-30 | 2026-12-30 | analogique | audit auth.ts + fix 2 commits (3314ef0, 4e0584f) |
| T-015 | L | 10 | 10 | 2026-12-30 | 2026-12-30 | analogique | migration Drizzle, 3 cycles test, audit Wdr6 |
| T-023 | L | 16 | 16 | 2026-12-30 | 2026-12-30 | analogique | 10 routes + migration 0036 + 779 tests, intégration |
| T-024 | L | 16 | 16 | 2026-12-30 | 2026-12-30 | analogique | limiteur Postgres, 6 routes + migration 0035 + 779 tests |
| T-025 | L | 8 | 8 | 2026-12-30 | 2026-12-30 | analogique | réconciliation migrations 0022→0033, journal, check:migrations |

---

## 8. Checklist validation estimation (avant vague)

- [ ] Toutes tâches `A_FAIRE`/`EN_COURS` ont `Taille` + `Heures prévues` + `Début` + `Méthode`.
- [ ] `ETA` vague = somme `Heures prévues` tâches restantes — cohérent avec `slots_cible` × durée session dispo.
- [ ] Aucune tâche `FAIT` sans `Heures réelles` (ou `à tracer` justifié).
- [ ] Sources citées pour chaque estimation (commit, rapport, session).
- [ ] Pas de PERT par tâche individuelle (sauf exception documentée).

---

## 9. Références recherche en ligne (axe 6)

- Keyhole Software — « Why Three-Point Estimation Fails for Individual Tasks » (PERT par tâche = effort sans précision).
- Planning Poker / Wideband Delphi — consensus d'équipe, mais ici agents uniques → analogique privilégié.
- #NoEstimates (Vasco Duarte) — calibrer sur historique réel plutôt qu'estimer → rétro-estimation git + rapports agents.
- Monte Carlo (Troy Magennis) — pour roll-up probabiliste, pas par tâche.
- SaaS production-readiness (Charity Majors, Liz Fong-Jones) — SLO/SLI, error budgets → appliqué aux ETA vagues (budget temps = slots × session).

---

*Document vivant — à mettre à jour à chaque vague (RSI couche 5).*