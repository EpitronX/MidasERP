# Routes API Phase 1 : Validation Zod manquante

**Audit A4** — Routes POST/PATCH avec corps non validé et cas Zod directs

---

## 📋 Contexte

L'audit A4 a identifié les routes API où le corps de la requête n'est pas validé via Zod, ainsi que les cas où une validation Zod est présente directement dans la route. Certaines routes utilisent déjà `validerCorps()` avec un schéma Drizzle+version, d'autres attendent une enveloppe de validation.

---

## ⚠️ Routes POST/PATCH sans validation Zod du corps

| Route | Méthode | Validation actuelle | Statut |
|---|---|---|---|
| `api/cotisations/[id]` | PATCH | Utilise `validerCorps(cotisationSchema.extend(champVersion), ...)` | ✅ Déjà validé (via schéma cotisation + version) |
| `api/releves-bancaires/import` | POST | Parsing CSV/form-data manuel, pas de schéma Zod JSON | ❌ **Manquant** |
| `api/chatter/[id]/pieces-jointes` | POST | Gestion form-data/fichier, pas de schéma Zod JSON | ❌ **Manquant** |
| `api/modules/[id]/suspendre` | POST | Toggle statut basé sur la valeur DB, pas de schéma Zod | ❌ **Manquant** |
| `api/modules/[id]/wasm` | POST | Upload binaire form-data, validation magic bytes only | ❌ **Manquant** |
| `api/support/tickets/[id]` | PATCH | **Route inexistante** (GET uniquement) — à créer avec validation | ❌ **Manquant** |

> **Note** : Les routes `cotisations/[id]/paiement`, `contacts/import` et `webhooks/universign` sont traitées séparément ci‑dessous car elles ont un statut mixte (certaines parties validées, pas d'autres) ou utilisent la validation Zod directement.

---

## ✅ Cas Zod directs (validation inline dans la route)

Ces routes valident leur corps en utilisant `zod` directement via `safeParse` ou `parse`, sans passer par `validerCorps()` du `lib/validation.ts`.

| Route | Schéma Zod utilisé | Observations |
|---|---|---|
| `api/contacts/import` | `contactSchema` (définie dans `src/lib/validation.ts` ligne 81) | La route `POST /api/contacts/import` valide chaque ligne CSV via `contactSchema.safeParse()`. ✅ Validé |
| `api/webhooks/universign` | `webhookUniversignSchema` (définie dans `src/app/api/webhooks/universign/route.ts` ligne 11) | La route `POST` valide le payload webhook via `webhookUniversignSchema.safeParse()`. ✅ Validé |

---

## 📌 Recommandations

1. **`api/releves-bancaires/import`** — Ajouter un schéma Zod pour valider la structure CSV avant le parsing, ou au moins valider les champs attendus après parsing.
2. **`api/chatter/[id]/pieces-jointes`** — La pièce jointe est un fichier form-data ; aucune validation JSON n'est nécessaire, mais il faudrait valider le champ `fichier` (type, taille, MIME).
3. **`api/modules/[id]/suspendre`** — Aucun corps JSON n'est attendu (le statut vient de la DB). Si une propriété future est ajoutée, prévoir un schéma Zod.
4. **`api/modules/[id]/wasm`** — Valider le fichier binaire WASM (déjà fait via les 4 octets `\0asm`) ; envisager un schéma Zod si des métadonnées supplémentaires sont acceptées.
5. **`api/support/tickets/[id]`** — Créer la route PATCH avec un schéma `ticketMajSchema` (déjà existant dans `src/lib/validation.ts` ligne 381) pour valider `statut` et `priorité`.

---

## 🔧 Schémas Zod disponibles dans `src/lib/validation.ts` à réutiliser

- `ticketMajSchema` — pour mise à jour de ticket (`statut`, `priorité`)
- `cotisationSchema` — déjà utilisée par `api/cotisations/[id]`
- `contactSchema` — déjà utilisée par `api/contacts/import`
- `webhookUniversignSchema` — déjà utilisée par `api/webhooks/universign`

---

**Généré le** — 28/12/2026 — dans le cadre de l'audit A4 Phase 1.