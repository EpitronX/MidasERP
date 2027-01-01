# W3C-3 — Audit RSI `sav-quota-reset` (Couche 1, Vague W3C, Agent 3/3)

**Périmètre audité (autorisé uniquement) :**
- `src/lib/sav-quota-reset.ts`
- `src/lib/sav-quota-reset.test.ts`

**Périmètre consulté en lecture seule (vérification critères) :** `Dockerfile` (ligne cron), `src/scripts/reset-quotas-sav.ts` (intégration cron/script). Aucun de ces fichiers n'a été modifié.

**Fichiers interdits non touchés :** autres `src/lib/*`, `drizzle/**`, `next.config.ts`, `package*.json`, fichiers bus, CRAFT-07.

---

## Résumé exécutif

| Critère | Statut | Détail |
|---|---|---|
| 1. Conventions FR, mapping Drizzle | ✅ OK | Nommage FR, commentaires FR, types FR. Lib pure (pas de mapping Drizzle dans le périmètre). |
| 2. Cron 1er du mois 00:00, fenêtre mois précédent, log JSON structuré | ✅ OK | `Dockerfile` : `0 0 1 * * ... src/scripts/reset-quotas-sav.ts` (L59). Script calcule fenêtre `[debutMoisPrecedent, debutMois)` et log JSON (`timestamp`, `action`, `moisPrecedent`, `moisCourant`, `result`). |
| 3. `resetQuotasSav` : reset atomique quotas tickets/mois + burst pour tous clients actifs | ⚠️ PARTIEL | Pas de fonction nommée `resetQuotasSav` avant audit (seulement `resetSavQuotasMensuel`). **Correctif auto appliqué** : alias `export const resetQuotasSav = resetSavQuotasMensuel`. Mais le reset réel est *fenêtré/implicite* (pas de compteur DB à remettre à zéro, cf. doc du module) ; pas de notion « burst » dans le modèle SAV ; pas de reset DB atomique dans la lib pure ; le script cible les clients avec abonnement (pas filtre `actif` explicite). Voir « Architecture / pending ». |
| 4. Log JSON structuré : clientId, palier, quotas avant/après, timestamp | ⚠️ PARTIEL | Le script loggue un JSON agrégé (pas par client, sans `palier`, sans `quotasAvant/Après`). **Correctif auto appliqué** : ajout de `LogResetSavClient` + `construireLogsResetSav()` (pure) produisant exactement la forme demandée par client. Intégration côté script non faite (hors périmètre). |
| 5. Intégration cron Dockerfile : `0 0 1 * *` | ✅ OK | Confirmé `Dockerfile` L59. |
| 6. Tests existants : 28 tests PASS | ✅ OK | 28/28 PASS avant correctif ; 34/34 PASS après ajout de 6 tests (28 existants + 6 nouveaux) — aucun test existant cassé. |
| 7. TypeScript strict + ESLint = 0 (périmètre) | ✅ OK | `npx eslint src/lib/sav-quota-reset.ts src/lib/sav-quota-reset.test.ts` → 0 erreur. `npx tsc --noEmit` global échoue sur `src/lib/monthly-wrapup.ts` (hors périmètre, pré-existant), mais **aucune erreur TS sur `sav-quota-reset.ts` / `sav-quota-reset.test.ts`**. |

---

## Constats détaillés

### C1 — Nom de fonction (critère 3)
- **Avant :** seule export `resetSavQuotasMensuel` (nommage FR cohérent mais différent du nom attendu par le critère).
- **Correctif auto :** ajout `export const resetQuotasSav = resetSavQuotasMensuel;` (alias typé, rétro-compatible). Le script existant continue d'importer `resetSavQuotasMensuel`.

### C2 — Forme du log JSON (critère 4)
- **Avant :** le script (`src/scripts/reset-quotas-sav.ts`) émet un log agrégé `{ timestamp, action, moisPrecedent, moisCourant, result }` sans détail par client (`palier`, `quotasAvant`, `quotasApres`).
- **Correctif auto (lib) :** ajout du type `LogResetSavClient` et de `construireLogsResetSav(snapshots, resultat, reference)` qui produit par client traité :
  - `action: "sav-quota-reset"`
  - `clientId`
  - `palier` (depuis snapshot, `null` par défaut)
  - `quotasAvant: { ticketsMoisPrecedent }` (volume mois écoulé)
  - `quotasApres: { ticketsMoisPrecedent: 0 }` (nouvelle fenêtre implicite)
  - `timestamp` ISO
- **Non fait (hors périmètre) :** brancher `construireLogsResetSav` dans `src/scripts/reset-quotas-sav.ts` pour émettre un log par client.

### C3 — Modèle métier réel vs. critère 3
- Le module documente (et le code confirme) un quota SAV **implicite basé sur fenêtre temporelle** (`created_at >= debutMoisCourant()`), sans colonne compteur à remettre à zéro. Le « reset » est donc un rollover naturel de fenêtre, pas une écriture DB atomique.
- Aucune notion de « burst » SAV dans le périmètre audité (ni dans le lib, ni dans le script). Le critère mentionne « burst » comme pour d'autres quotas (ex. IA) mais le modèle SAV n'en porte pas.
- Le script sélectionne les clients ayant un abonnement (`abonnements`), pas explicitement les clients « actifs » (filtre statut absent).

### C4 — Qualité du code (critère 1/7)
- Fonctions pures, typées strictement, pas de `any`, pas d'accès env/DB.
- Gestion des cas limites déjà solide (id vide/trim, doublon, compteur négatif/NaN/Infinity, filtre ciblé, signatures flexibles).
- Tests déterministes (dates UTC fixes, pas de dépendance temps réel).

---

## Correctifs auto appliqués (périmètre autorisé)

1. `src/lib/sav-quota-reset.ts`
   - Ajout `palier?: string | null` sur `SnapshotQuotaSavClient` (optionnel, rétro-compatible).
   - Ajout type `LogResetSavClient` (forme JSON structurée demandée).
   - Ajout `construireLogsResetSav()` (pure, testable) pour logs par client (`clientId`, `palier`, `quotasAvant/Après`, `timestamp`).
   - Ajout alias `resetQuotasSav = resetSavQuotasMensuel`.
2. `src/lib/sav-quota-reset.test.ts`
   - Ajout 6 tests : alias `resetQuotasSav` (2) + `construireLogsResetSav` (4).
   - Les 28 tests existants restent inchangés et PASS.

---

## Vérifications exécutées

```powershell
npx.cmd vitest run src/lib/sav-quota-reset.test.ts
# => 1 fichier, 34 tests PASS (28 existants + 6 ajoutés)

npx.cmd eslint src/lib/sav-quota-reset.ts src/lib/sav-quota-reset.test.ts
# => 0 erreur

npx.cmd tsc --noEmit
# => échec global pré-existant hors périmètre (src/lib/monthly-wrapup.ts / .test.ts)
# => 0 erreur sur src/lib/sav-quota-reset.ts et src/lib/sav-quota-reset.test.ts
```

---

## Architecture / pending (hors périmètre, à arbitrer)

1. **[SPEC vs IMPL] Reset atomique DB + burst + clients actifs** : le critère 3 demande un reset atomique « tickets/mois + burst pour tous clients actifs ». Le modèle SAV actuel est fenêtré (sans compteur) et sans burst. Décision à trancher : (a) aligner la spec sur le modèle fenêtré réel, ou (b) introduire un compteur/burst persisté en DB (migration + service + transaction) — changement d'architecture, human-in-the-loop.
2. **[SCRIPT hors périmètre] Logs par client** : brancher `construireLogsResetSav()` dans `src/scripts/reset-quotas-sav.ts` pour émettre un log JSON par client (clientId/palier/quotasAvant/Après/timestamp) en plus/à la place du log agrégé actuel. Fichier interdit à cet agent.
3. **[SCRIPT hors périmètre] Filtre « clients actifs »** : le script sélectionne les clients avec abonnement, sans filtre de statut actif. À confirmer selon définition « actif » (abonnement actif / client actif).
4. **[GLOBAL pré-existant] `tsc --noEmit` KO** sur `src/lib/monthly-wrapup.ts` et son test (erreur de type `never` sur union de cartes). Hors périmètre, mais bloque le gate TS global.

---

## Fichiers modifiés

- `src/lib/sav-quota-reset.ts` (alias + types + helper log)
- `src/lib/sav-quota-reset.test.ts` (6 tests ajoutés, 28 existants intacts)
- `W3C-3-sav-quota-reset-audit.md` (ce rapport)
