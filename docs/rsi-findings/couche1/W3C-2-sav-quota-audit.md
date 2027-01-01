# W3C-2 — Audit RSI `sav-quota`

**Périmètre (autorisé uniquement)**  
- `src/lib/sav-quota.ts`
- `src/lib/sav-quota.test.ts`

**Hors périmètre (non touché)** : tout autre `src/lib/*`, `drizzle/**`, `next.config.ts`, `package*.json`, fichiers bus, CRAFT-07.

---

## 1) Résumé exécutif

| Critère | Statut | Détail |
|---|---|---|
| 1. Conventions FR / mapping Drizzle | ✅ OK | Noms FR (`evaluerQuotaSav`, `obtenirPlafondSav`, `obtenirQuotaSav`, `estQuotaDepasse`, `EtatQuotaSav`), commentaires FR, mapping camelCase↔snake_case cohérent (`plafondTicketsSavNegocie`, `plafondTicketsSavParMois`, `clientId`, `createdAt`). |
| 2. Quotas SAV par palier + burst + SLA | ⚠️ Partiel | Quota mensuel par palier OK (plafond négocié prioritaire, sinon plafond palier via jointure `abonnements`/`paliers_tarifs`/`clients`). **Burst : absent. SLA : absent** du module. |
| 3. `evaluerQuotaSav` : quota mensuel + burst + reset mensuel | ⚠️ Partiel | Vérification quota mensuel OK (pur). **Burst absent**. Reset mensuel **implicite** (fenêtre `debutMoisCourant()` UTC utilisée par `obtenirQuotaSav`) ; pas de reset de compteur car design count-based. |
| 4. `incrementerQuotaSav` / `decrementerQuotaSav` atomiques | N/A (design) | Non présents. Le module est **count-based** (source de vérité = `COUNT(tickets)` du mois). Pas de compteur stocké → pas de dérive, pas d'incrément/décrément atomique nécessaire. Voir « Architecture pending ». |
| 5. `estQuotaDepasse` + fail-open DB | ✅ Corrigé | Fonction absente → **ajoutée** (`estQuotaDepasse`) avec fail-open sur erreur DB (retourne `false`, ne bloque jamais le SAV). Injection de `lireQuota` pour testabilité. |
| 6. Intégration `sav-quota-reset.ts` (cron 1er mois 00:00) | ✅ Confirmée (lecture indicielle) | `src/lib/sav-quota-reset.ts` et `src/scripts/reset-quotas-sav.ts` existent (confirmé par recherche). CHANGELOG indique cron Docker `0 0 1 * *` + 28 tests reset. Le reset est cohérent avec le design count-based (pas de compteur à remettre à zéro). |
| 7. Tests existants / couverture | ✅ Amélioré | Avant : 4 tests (seulement `evaluerQuotaSav`). Après : **8 tests** (+4 pour `estQuotaDepasse` : dépassement, dans le forfait, plafond inconnu, fail-open DB). |
| 8. TypeScript strict + ESLint = 0 | ✅ OK (périmètre) | ESLint cible : **0 erreur**. Vitest cible : **8/8 PASS**. `tsc --noEmit` global : **5 erreurs préexistantes hors périmètre** dans `src/lib/monthly-wrapup.ts` et `src/lib/monthly-wrapup.test.ts` (aucune erreur dans `sav-quota*`). |

---

## 2) Audit détaillé

### 2.1 `src/lib/sav-quota.ts`

- **Modèle de calcul** : quota calculé par agrégation DB (`count()` sur `tickets` où `clientId` match et `createdAt >= debutMoisCourant()`), puis comparaison au plafond. Pas d'état compteur mutable → pas de problème de concurrence/drift.
- **Plafond** : `obtenirPlafondSav` sélectionne `abonnements.plafondTicketsSavNegocie ?? paliersTarifs.plafondTicketsSavParMois` avec jointure `abonnements` → `clients` → `paliers_tarifs` (palier + typeStructure). `null` = plafond inconnu (Custom non négocié) → jamais hors forfait (`evaluerQuotaSav`).
- **Fenêtre mensuelle** : `debutMoisCourant()` utilise UTC (`Date.UTC(année, mois, 1)`) — cohérent avec un calcul serveur déterministe. Le « reset » mensuel est donc automatique au changement de mois (pas de cron nécessaire pour remettre un compteur à zéro).
- **Fail-open** : absent avant audit sur chemin DB. Ajout de `estQuotaDepasse` qui capture toute erreur de lecture quota et retourne `false` (fail-open), conformément au critère 5.
- **Pas de blocage** : le module expose un signal (`horsForfait`/`estQuotaDepasse`) ; la décision de blocage appartient aux appelants (le commentaire existant l'indique déjà).

### 2.2 `src/lib/sav-quota.test.ts`

- Couvre les cas purs essentiels : plafond `null`, au plafond, dépassement, palier Découverte (`plafond=0`).
- Ajout de la couverture `estQuotaDepasse` (4 cas) incluant le fail-open DB.

### 2.3 Intégration constatée (lecture seule)

- `obtenirQuotaSav` utilisé par : `src/app/api/sav/quota/route.ts`, `src/app/api/sav/tickets/route.ts`, `src/app/sav/[id]/page.tsx` (grep).
- `sav-quota-reset.ts` / `reset-quotas-sav.ts` présents (grep + CHANGELOG). Non modifiés.

---

## 3) Correctifs appliqués (auto)

1. **`src/lib/sav-quota.ts`** — ajout `estQuotaDepasse(clientId, lireQuota = obtenirQuotaSav): Promise<boolean>` :
   - retourne `true` si quota hors forfait, `false` sinon ;
   - **fail-open** : `catch` → `false` (erreur DB ne bloque jamais la création de ticket SAV) ;
   - paramètre `lireQuota` injectable (défaut `obtenirQuotaSav`) pour tests unitaires sans mock DB.
2. **`src/lib/sav-quota.test.ts`** — ajout import `vi` + `estQuotaDepasse` et 4 tests (dépassé, OK, plafond inconnu, fail-open erreur DB).

Aucun autre fichier modifié.

---

## 4) Architecture pending (human-in-the-loop / décision produit)

| # | Sujet | Constat | Recommandation |
|---|---|---|---|
| A1 | **Burst** | Aucun concept de burst (dépassement temporaire toléré) dans le module ni visible dans le schéma exposé au quota. Le critère mission le mentionne. | Décider si le burst est requis. Si oui : ajouter champ(s) schéma (ex. `burstTicketsSav` par palier/abonnement) + logique `horsForfait = ticketsCeMois > (plafond + burst)` + migration Drizzle (additive) + tests. **Hors scope auto** (schéma/migration). |
| A2 | **SLA** | Aucun calcul SLA dans `sav-quota.ts`. SLA (délais de réponse/résolution) est une dimension différente du quota volumétrique. | Clarifier le besoin : si SLA SAV attendu, le porter dans un module dédié (ex. `sav-sla.ts`) branché sur les timestamps tickets/messages, pas dans le quota. |
| A3 | **incrementer/decrementer atomiques** | Absents. Le design actuel est count-based (pas de compteur), ce qui élimine la dérive et rend l'atomicité de compteur sans objet. | **Conserver le design count-based** sauf besoin perf prouvé. Si passage à compteur stocké : prévoir transaction/`UPDATE ... SET n = n + 1` atomique + réconciliation cron. |
| A4 | **Fail-open sur `obtenirQuotaSav`/`obtenirPlafondSav`** | Ces fonctions propagent les erreurs DB (comportement actuel). `estQuotaDepasse` encapsule désormais le fail-open. | Vérifier les appelants (`/api/sav/quota`, `/api/sav/tickets`, page SAV) : s'ils doivent aussi être fail-open, les faire passer par `estQuotaDepasse` ou wrapper try/catch local. (Non modifié : hors périmètre.) |
| A5 | **`debutMoisCourant` non exporté** | Helper privé, non testable directement. | Optionnel : exporter pour tests de bord de mois (UTC). Faible priorité ; le comportement est couvert indirectement. |

---

## 5) Vérifications exécutées

| Commande | Résultat |
|---|---|
| `npx.cmd vitest run src/lib/sav-quota.test.ts` | ✅ 1 fichier, **8 tests PASS** |
| `npx.cmd eslint src/lib/sav-quota.ts src/lib/sav-quota.test.ts` | ✅ **0 erreur** |
| `npx.cmd tsc --noEmit` | ⚠️ **5 erreurs préexistantes hors périmètre** (`src/lib/monthly-wrapup.ts:248`, `src/lib/monthly-wrapup.test.ts:151-154`) — **0 erreur dans `sav-quota.ts` / `sav-quota.test.ts`** |

---

## 6) Fichiers modifiés

- `src/lib/sav-quota.ts` (ajout `estQuotaDepasse` fail-open)
- `src/lib/sav-quota.test.ts` (ajout 4 tests)
- `docs/rsi-findings/couche1/W3C-2-sav-quota-audit.md` (ce rapport)
