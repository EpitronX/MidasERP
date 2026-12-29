# Audit routes API [id] / ciblées — 2026-12-28 (lecture seule)

## Routes [id] vérifiées (pattern conforme)
- `evenements/[id]` : GET/PATCH/DELETE. RBAC lecture/écriture, Zod+version sur PATCH, 400/404/409, DELETE via helper.
- `contacts/[id]` : PATCH/DELETE. RBAC écriture, Zod+version PATCH, DELETE via `supprimerParId`.
- `questionnaires/[id]` : GET/PATCH/DELETE. RBAC lecture/écriture, Zod PATCH, 404/400/409 via helper delete.
- `paiements/[id]` : GET/PATCH/DELETE. RBAC lecture/écriture, Zod+version PATCH, 400/404/409.
- `budget/[id]` : GET/PATCH/DELETE. RBAC lecture/écriture, Zod+version PATCH, 400/404/409.
- `cotisations/[id]` : GET/PATCH/DELETE. RBAC lecture/écriture, Zod+version PATCH, 400/404/409.
- `documents/[id]` : GET/PATCH/DELETE. RBAC lecture/écriture/suppression, garde `gedActive()` sur GET/PATCH (403), Zod PATCH, retrait logique DELETE.
- `artistes/[id]` : PATCH/DELETE. RBAC écriture + portée `clauseResponsable`, Zod+version PATCH, DELETE via helper.

## Routes spécifiques notables
- `questionnaires/[id]/reponses` : POST public (pas RBAC session) mais exige questionnaire publié+`accesPublic`, validation Zod + contrôle champs obligatoires; GET protégé RBAC lecture.
- `cles-api/[id]` : PATCH révocation protégé par clé interne `CLES_API_CLE_INTERNE` + scoping `clientId`, Zod, 204/400/404.
- `cotisations/[id]/paiement` : POST RBAC écriture, pas de corps JSON attendu (params URL), vérifie Stripe/config/existence/déjà payé.
- `modules/[id]/suspendre` : POST RBAC écriture, toggle statut, pas de corps.
- `modules/[id]/wasm` : POST RBAC écriture, upload binaire WASM contrôlé (magic bytes, taille, version approuvée).
- `chatter/[id]/pieces-jointes` : POST RBAC écriture sur entité du message, form-data fichier, validation MIME/taille.
- `contacts/import` : POST RBAC écriture, parsing CSV, validation par ligne via `contactSchema`, aperçu puis confirmation.
- `releves-bancaires/import` : POST RBAC écriture, form-data fichier (CSV/OFX), parsing serveur, insertion transactionnelle.
- `webhooks/universign` : POST serveur-à-serveur, signature JWS + schéma Zod, idempotence pratique (ignore déjà signé/inconnu).

## Chemins inexistants (vérifiés)
`prospects/[id]`, `campagnes/[id]` (prospection utilise `prospection/campagnes/...`), `salles/[id]`, `reservations/[id]`, `depenses/[id]`, `tickets/[id]` (support sous `support/tickets/[id]`), `groupes/[id]` (existe `whatsapp-groupes`), `chatter/[id]/route.ts` (seulement `pieces-jointes`), `categories-budget/[id]`.

## À confirmer / suite
- Compléter avec routes non-[id] restantes du rapport A4 (auth/logout, billets/entree, mentions/lu, anonymiser, renouveler page publique, parametres-api clés DELETE proxy, etc.).
- Les scripts check indiquent 17 routes POST/PATCH/PUT sans `validerCorps` (heuristique) et 39 routes sans vérificateur standard (heuristique, inclut endpoints publics/webhooks/auth).
