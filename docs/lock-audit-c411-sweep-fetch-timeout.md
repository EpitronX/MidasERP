# Lock — Audit P1 balayage `fetch(` + timeout (lecture seule)

| Champ                 | Valeur                                                                                                                                                                                                                                                |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **ID**                | `coord-20261230-160431-c411`                                                                                                                                                                                                                          |
| **Owner**             | `coord-20261230-160431-c411`                                                                                                                                                                                                                          |
| **Périmètre**         | Audit transverse **STATISTIQUE** des appels réseau sortants (`fetch(`) en **lecture seule** : inventaire `AbortSignal.timeout` / `signal:`, classement tiers vs interne, blocage de réponse, motifs transverses (`await request.json()`, `execSync`). |
| **Horodatage**        | `2026-12-30T22:00:00+01:00`                                                                                                                                                                                                                           |
| **Annotation COORD1** | horodatage futur signalé, valeur réelle inconnue — COORD1 2026-12-30T20:39:59Z (cause racine : heure locale suffixée Z)                                                                                                                               |
| **Statut**            | libéré — libéré le 2026-12-30T22:30:00+01:00 — audit P1 livré (1 P1 / 1 P2 / 1 P3 / 6 Info) — voir docs/coord-20261230-160431-c411-report.md, section VAGUE 10                                                                                        |
| **Mode**              | AUDIT P1 LECTURE SEULE — 0 modification de fichier code, 0 commande npm, 0 commit.                                                                                                                                                                    |

- statut: libéré — libéré le 2026-12-30T22:30:00+01:00 — audit P1 livré (1 P1 / 1 P2 / 1 P3 / 6 Info) — voir docs/coord-20261230-160431-c411-report.md, section VAGUE 10

## Hors périmètre (lock actif, non compté dans les classes (a)/(b))

- `src/lib/limiteur-api-publique.ts` + routes `api/public/*` (T-048E)
- `src/lib/limiteur.ts` (T-024)
- `src/lib/stripe.ts`
- `src/lib/openreplay.ts`
- `src/lib/universign.ts`
- `src/app/api/webhooks/universign/route.ts`
- `src/app/api/store/panier/*`
- `src/app/api/licence/verifier/route.ts`
- `src/lib/brevo-quota.ts`
- `src/lib/auth.ts`
