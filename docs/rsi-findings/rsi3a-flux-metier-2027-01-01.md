# RSI ③a — Findings flux métier 1-4 (couches 2+3, R20)

Date : 2027-01-01  
Auteur : agent RSI ③a (iceman-free)  
Périmètre audité (lecture seule src/) : `src/app/api/{billets,evenements,paiements,licence,stripe,webhooks,support,sav,parametres-api}/**`, `src/app/{billets,evenements}/**` (structure), `src/lib/{billetterie-anti-surreservation,diffusion,ledger,prorata,sepa,stripe,webhooks,sav-*,registre-cache,modules-client,universign,api,validation,autorisation}*`, `src/db/schema.ts`, `src/db/schema-metier.ts`, migrations `drizzle/0032,0034,0038,0040`.  
Hors périmètre / interdits respectés : aucune écriture `src/`, aucun touch `ledger.ts`/`prorata.ts` (B3 en vol), aucun touch docs coord/history/pending/rsi2/rsi3b.

## Synthèse

| Flux | Score /100 | Verdict |
|---|---:|---|
| 1. Billetterie / événements | 68 | Conventions globales OK, mais anti-surréservation non branchée sur la création interne et capacité non pilotable par API. |
| 2. Paiements / Stripe / licence | 62 | Licence solide ; webhook Stripe/idempotence et cohérence paiement↔ledger présentent des risques réels. |
| 3. Comptabilité / Grand Livre / Prorata / SEPA | 55 | Invariants comptables partiels côté service, mais immutabilité DB incomplète, atomicité/idempotence insuffisantes, lib SEPA non exposée. |
| 4. SAV / quota / registre | 82 | Bons patterns D13/S2S/fail-closed borné ; quelques incohérences de convention et zones fail-open à expliciter. |
| **GLOBAL ③a** | **67** | **Base fonctionnelle présente ; dettes majeures sur idempotence paiement/webhook, atomicité/traçabilité comptable et cohérence billetterie.** |

---

## Flux 1 — Billetterie / événements

### Constat couverture
- API : `src/app/api/evenements/route.ts`, `src/app/api/evenements/[id]/route.ts`, `src/app/api/evenements/[id]/diffusion/route.ts`, `src/app/api/billets/route.ts`, `src/app/api/billets/[id]/route.ts`, `src/app/api/billets/[id]/annuler/route.ts`, `src/app/api/billets/[id]/entree/route.ts`, `src/app/api/diffusion/[id]/route.ts`.
- Services/libs : `src/lib/billetterie-anti-surreservation.ts`, `src/lib/diffusion.ts`, `src/lib/validation.ts` (`evenementSchema`, `billetSchema`, `diffusionMajSchema`).
- Schéma : `src/db/schema-metier.ts` (`evenements` L147-172, `diffusion` L199-216, `billets` L228-245).

### Findings

- **F1-CRIT (cohérence métier)** — Anti-surréservation non appliquée au flux de création interne. `POST /api/billets` crée le billet via `creerAvecAudit` (`src/app/api/billets/route.ts:55-60`) sans appeler `reserverBilletAvecGestionCapacite` (`src/lib/billetterie-anti-surreservation.ts:74+`) ; il ne gère ni `statut`, ni `rangListeAttente`, ni verrou de capacité. Le service atomique existe mais n'est branché que par d'autres flux (ex. webhook Stripe). Impact : dépassement de jauge possible, liste d'attente jamais alimentée côté back-office.
- **F1-MAJ (cohérence schéma↔API)** — Capacité événement non pilotable. `evenements.capacite` existe (`src/db/schema-metier.ts:170`) et est lue en SQL par l'anti-surréservation (`src/lib/billetterie-anti-surreservation.ts:78-80`), mais `evenementSchema/evenementMajSchema` n'exposent pas `capacite` (`src/lib/validation.ts:41-58`) et `PATCH /api/evenements/[id]` ne la persiste pas (`src/app/api/evenements/[id]/route.ts:68-76`). Impact : fonctionnalité de jauge inactivable par API/UI standard.
- **F1-MAJ (RLS/cohérence contrôle d'accès)** — `GET /api/evenements/[id]/diffusion` vérifie le droit table mais pas le périmètre responsable ni l'ID. Pas d'`idSchema`, pas d'`accesAutorise` (`src/app/api/evenements/[id]/diffusion/route.ts:14-28`) alors que `GET/PATCH` événement et `PATCH /api/diffusion/[id]` appliquent ce contrôle (`src/app/api/evenements/[id]/route.ts:32-35`, `src/app/api/diffusion/[id]/route.ts:30-74`). Impact : fuite d'information de diffusion inter-portefeuilles pour rôles scopés.
- **F1-MAJ (RLS/suppression)** — `DELETE /api/evenements/[id]` délègue à `supprimerParId` sans clause RLS (`src/app/api/evenements/[id]/route.ts:90-99`, `src/lib/api.ts:17-40`). `supprimerParId` ne connaît que le droit table. Impact : suppression possible hors périmètre responsable si le rôle possède le droit suppression.
- **F1-MIN (conventions API)** — Routes de scan/annulation sans `idSchema` : `POST /api/billets/[id]/entree` (`src/app/api/billets/[id]/entree/route.ts:22`) et `POST /api/billets/[id]/annuler` (`src/app/api/billets/[id]/annuler/route.ts:20`). Convention repo = valider l'identifiant.
- **F1-MIN (convention auth)** — `POST /api/billets/[id]/entree` réimplémente l'auth manuellement (`obtenirSession` + `estAutorise`, `src/app/api/billets/[id]/entree/route.ts:13-20`) au lieu du pattern `verifierDroit` utilisé ailleurs ; comportement équivalent mais incohérent.
- **F1-MIN (UX/API)** — Scan retourne `scanneLe: new Date()` côté réponse (`src/app/api/billets/[id]/entree/route.ts:34`) plutôt que l'horodatage réellement persisté.
- **F1-MIN (intégrité opérationnelle)** — `DELETE /api/billets/[id]` supprime la ligne (`src/app/api/billets/[id]/route.ts:111-145`) alors que l'annulation métier avec promotion existe (`/api/billets/[id]/annuler`). Le choix est documenté, mais sans garde UI/API il contourne la promotion/liste d'attente.

### Recommandations
- Brancher `POST /api/billets` sur `reserverBilletAvecGestionCapacite` (ou appliquer la même transaction/verrou) et aligner la réponse sur `misEnListeAttente`.
- Exposer `capacite` dans les schémas Zod + PATCH événement (validation >0 / nullable) et afficher l'état dans l'UI.
- Ajouter `idSchema` + `accesAutorise` (ou clause responsable) au GET diffusion événement ; factoriser le contrôle d'accès billet (actuellement dupliqué GET/PATCH/DELETE).
- Introduire une suppression scopée RLS (helper supprimant avec clause where additionnelle) ou interdire la suppression hors périmètre avant `supprimerParId`.

---

## Flux 2 — Paiements / Stripe / licence

### Constat couverture
- API : `src/app/api/paiements/route.ts`, `src/app/api/paiements/[id]/route.ts`, `src/app/api/licence/verifier/route.ts`, `src/app/api/stripe/webhook/route.ts`, `src/app/api/webhooks/{dispatch,abonnements,universign}/route.ts`.
- Libs : `src/lib/stripe.ts`, `src/lib/webhooks.ts`, `src/lib/brevo-quota.ts` (contexte quota), `src/lib/registre-cache.ts`, `src/lib/universign-webhook.ts`.
- Tests présents : `route.test.ts` sur licence, stripe webhook, webhooks abonnements/universign.

### Findings

- **F2-CRIT (idempotence Stripe)** — `invoice.paid` crée des lignes de revenu sans garde d'idempotence. `enregistrerRevenuFacture` insère `revenusAuteursModules` à chaque appel (`src/app/api/stripe/webhook/route.ts:83-115`) et le handler `invoice.paid` (`:265-272`) ne journalise pas `event.id` / `invoice.id`. Le schéma `revenus_auteurs_modules` n'a pas de contrainte d'unicité métier (`src/db/schema.ts:458+`). Impact : doublons de revenus (rejeu Stripe, retries, double livraison).
- **F2-MAJ (idempotence Stripe)** — `checkout.session.completed` (billet/don) non dédupliqué. Billet vitrine : vérifie montant et `payment_status` puis appelle `reserverBilletAvecGestionCapacite` (`:206-227`) sans clé d'idempotence de session/événement ; un rejeu peut créer plusieurs billets. Don : insertion directe (`:233-249`) et le commentaire admet l'absence de déduplication — acceptable pour clics distincts, dangereux pour rejeu webhook.
- **F2-MAJ (cohérence paiement↔ledger)** — Suppression/modification de paiement sans compensation ledger. `POST` crée une écriture ledger non bloquante (`src/app/api/paiements/route.ts:53-63`), mais `PATCH` (`src/app/api/paiements/[id]/route.ts:24-55`) et `DELETE` (`:57-62`) ne contrepassent ni ne synchronisent l'écriture. Impact : Grand Livre incohérent avec le métier après correction/suppression.
- **F2-MAJ (conventions/validation)** — Routes paiements n'utilisent pas `lireCorps` et certaines ne valident pas l'ID. `POST`/`PATCH` font `request.json()` direct (`src/app/api/paiements/route.ts:36`, `src/app/api/paiements/[id]/route.ts:30`) ; `GET/PATCH/DELETE` par id ne passent pas `idSchema`. Incohérent avec la convention `lireCorps`/`validerCorps`/`idSchema`.
- **F2-MIN (observabilité API)** — `GET /api/paiements` renvoie toute la table sans pagination (`src/app/api/paiements/route.ts:24-30`), contrairement aux listes paginées (événements, billets).
- **F2-MIN (webhooks sortants)** — `POST /api/webhooks/abonnements` utilise `request.json()` direct (`src/app/api/webhooks/abonnements/route.ts:23`) ; pas d'idempotence (admin-only, impact limité).
- **F2-MIN (stripe config)** — Webhook Stripe retourne 500 si `STRIPE_WEBHOOK_SECRET` absent (`src/app/api/stripe/webhook/route.ts:136-142`). Correct côté sécurité (pas de traitement non signé), mais la sémantique 500 peut générer bruit/retries selon contexte ; acceptable si secret requis.
- **F2-OK (licence)** — `GET /api/licence/verifier` applique garde S2S en premier, quota partagé, validation UUID, fail-closed statut/dateFin, 503 JSON sur indisponibilité DB (D13) (`src/app/api/licence/verifier/route.ts:49-136`). Bon alignement sécurité + D13.
- **F2-OK (universign webhook)** — Signature JWS, rate-limit sur échec signature, borne 64 Ko, idempotence sur transaction déjà signée/inconnue, cleanup fichier orphelin sur échec DB (`src/app/api/webhooks/universign/route.ts:45-189`).

### Recommandations
- Ajouter une table de déduplication webhook Stripe (event.id unique, ou empreinte `type+object.id+periode`) avec claim atomique avant side-effects ; rendre `invoice.paid` idempotent par facture/période.
- Pour billet/don checkout, persister l'identifiant de session Stripe (ou idempotency key) et ignorer les rejeux ; conserver la vérification `payment_status === paid`.
- Définir la stratégie comptable des paiements : interdire suppression après écriture validée, ou générer écriture de contrepassation ; ne jamais laisser PATCH/DELETE silencieusement désynchroniser le ledger.
- Uniformiser `lireCorps` + `idSchema` sur les routes paiements/webhooks abonnements.

---

## Flux 3 — Comptabilité / Grand Livre / Prorata / SEPA

### Constat couverture
- API : `src/app/api/comptabilite/{comptes, ecritures,ecritures/[id],ecritures/[id]/valider,ecritures-prorata}/route.ts`.
- Libs : `src/lib/ledger.ts`, `src/lib/prorata*.ts`, `src/lib/sepa.ts`.
- Schéma/migrations : `src/db/schema-metier.ts:1056+` (`comptes_comptables`, `ecritures_comptables`, `lignes_ecriture`, `ecritures_prorata`) ; `drizzle/0038_grand_livre_immuable.sql`, `drizzle/0040_prorata_ecritures.sql`.
- B3 en vol : `src/lib/ledger.ts` (ne pas modifier).

### Findings

- **F3-CONFIRMÉ (B3 en vol, connu)** — `src/lib/ledger.ts:159` : usage de `inArray(...)` dans la vérification des comptes actifs signalé comme incompatible avec le placeholder `postgres.js` (`?`) dans le contexte B3. **CONFIRMÉ — fix B3 en vol** (non re-découvert, non corrigé).
- **F3-CRIT (cohérence comptable montant)** — Risque de facteur 100 sur montants prorata/paiement. `creerEcritureDepuisPaiement` calcule `montantCentimes = Math.round(Number(montant) * 100)` puis le passe comme `montant` de ligne (`src/lib/ledger.ts:611-637`) ; `creerEcritureProrata` fait de même (`:303-317`) ; `creerEcriture` stocke `montant.toString()` en `numeric(15,2)` (`:192-199`) alors que les montants métier source sont en euros (`paiements.montant*`, commentaire de paramètre prorata « centimes » contradictoire). Impact potentiel : écritures 100x si le contrat n'est pas aligné.
- **F3-CRIT (cohérence traceabilité prorata)** — `creerEcritureProrata` ne persiste aucune ligne dans `ecritures_prorata`. La table de traçabilité existe (`schema-metier.ts:1126+`, migration `0040_prorata_ecritures.sql`) mais le service (`src/lib/ledger.ts:269-327`) crée seulement des écritures enfant `_P{index}` et retourne leurs IDs. Impact : perte de lien mère/période/mode en base, audit prorata incomplet.
- **F3-MAJ (immutabilité DB)** — Immutabilité du Grand Livre non enforced en base. Migration 0038 crée tables/contraintes/FK mais aucun trigger `BEFORE UPDATE/DELETE` ni révocation de privilèges (`drizzle/0038_grand_livre_immuable.sql`). Le service interdit les routes de modification/suppression, mais `validerEcriture` met à jour l'écriture (`src/lib/ledger.ts:536-585`) et rien n'empêche un UPDATE/DELETE SQL direct hors service.
- **F3-MAJ (atomicité)** — `creerEcriture` insère l'en-tête puis les lignes hors transaction (`src/lib/ledger.ts:178-200`). Un échec d'insertion des lignes (FK, contrainte, crash) peut laisser une écriture orpheline sans lignes. `creerEcritureProrata` boucle sans transaction globale (`:304-327`) => création partielle possible.
- **F3-MAJ (unicité référence)** — Unicité de `reference` vérifiée par lecture puis insertion (`src/lib/ledger.ts:167-175`) sans contrainte UNIQUE en schéma/migration 0038 (`schema-metier.ts:1071-1085`, `0038` L20-33). Impact : race condition concurrente possible sur la même référence.
- **F3-MAJ (logique paiement→ledger)** — `creerEcritureDepuisPaiement` génère une écriture débit/crédit sur le même compte de trésorerie (`src/lib/ledger.ts:633-641`, commentaire « À adapter »). Impact : écriture équilibrée mais comptablement fausse (pas de contrepartie produit/client).
- **F3-MIN (exposition API/erreurs)** — Routes compta renvoient `erreur.message` brut (`src/app/api/comptabilite/ecritures/route.ts:35`, `[id]/valider/route.ts:28`, `ecritures-prorata/route.ts:39`) et utilisent `request.json()` direct sur POST. Pas de fuite de stack, mais messages internes exposés.
- **F3-MIN (dead code / surface non branchée)** — `src/lib/sepa.ts` fournit `genererPain001/pain008/genererFacturXCii` mais aucun endpoint API ne les expose (recherche `rg pain001|pain008|facturx src/app/api` vide). Les seules mentions SEPA dans l'API concernent `sepa_debit` Stripe, sans lien avec ce lib.
- **F3-OK (validations de base)** — Contrôles présents : équilibre débit/crédit, montants > 0, au moins un débit/crédit, journal autorisé, date valide, comptes actifs existants, idempotence `avecIdempotence` sur POST écritures/prorata.

### Recommandations
- **Après fix B3** : ajouter transaction DB sur création écriture+ lignes et sur prorata (tout-ou-rien) ; ajouter contrainte UNIQUE sur `ecritures_comptables.reference`.
- Ajouter trigger DB d'immutabilité (bloquer UPDATE/DELETE sur lignes ; limiter UPDATE écritures aux seuls champs de validation via trigger dédié) + politique de contrepassation.
- Corriger le contrat d'unité monétaire (euros vs centimes) de façon unique et testée avant toute exposition comptable.
- Faire persister `ecritures_prorata` lors de `creerEcritureProrata` et lier les IDs enfants.
- Remplacer l'écriture paiement « même compte » par un schéma de contrepartie paramétré (compte produit/client) et tests métier.

---

## Flux 4 — SAV / quota / registre

### Constat couverture
- API client/proxy : `src/app/api/support/tickets/**`, `src/app/api/parametres-api/cles/**`.
- API registre : `src/app/api/sav/tickets/**`, `src/app/api/sav/quota/route.ts`.
- Libs : `src/lib/sav-registre.ts`, `src/lib/sav-quota.ts`, `src/lib/registre-cache.ts`, `src/lib/modules-client.ts`, `src/lib/annuaire-quota.ts`, `src/lib/pages-publiques-quota.ts`, `src/lib/cles-api-registre.ts`, `src/lib/universign.ts`.

### Findings

- **F4-MAJ (conventions / robustesse entrée)** — `POST /api/sav/tickets` (registre) utilise `request.json()` direct (`src/app/api/sav/tickets/route.ts:66`) au lieu de `lireCorps`; de même certaines routes webhooks admin. Impact : gestion d'erreur JSON invalide moins homogène que la convention.
- **F4-MAJ (quota S2S sans observabilité de refus)** — Le quota SAV est calculé puis renvoyé, jamais appliqué bloquant (`src/lib/sav-quota.ts:16-26,60-87`, `src/app/api/sav/tickets/route.ts:99-101`). C'est conforme au choix produit (« jamais bloquant ») mais l'état « hors forfait » n'est pas tracé comme événement exploitable (audit/alerte) côté registre.
- **F4-MIN (fail-open config)** — `obtenirPlafondSav` renvoie `null` si aucune config palier/abonnement ne matche (`src/lib/sav-quota.ts:56-58`) ; `evaluerQuotaSav` considère alors `horsForfait=false` (`:24`). Fail-open fonctionnel (pas de blocage SAV) mais peut masquer une erreur de configuration tarifaire.
- **F4-MIN (convention RBAC)** — Route registre SAV GET branche S2S manuelle vs `verifierDroit` selon présence de `clientId` (`src/app/api/sav/tickets/route.ts:18-57`). C'est justifié (double appelant), mais la logique d'auth est spécifique et doit rester strictement avant toute donnée ; le S2S clientId invalide est bien refusé 400 (bon point).
- **F4-MIN (duplication garde HTTPS)** — `estUrlRegistreSecurisee` est dupliquée dans `src/lib/registre-cache.ts:63-70` et `src/lib/modules-client.ts:88-95`. Risque de dérive mineur.
- **F4-OK (D13 / registre)** — `sav-registre.ts` applique repli non bloquant, timeout 5s, validation Zod stricte, URL https obligatoire, entête `x-cle-interne` seulement si configuré (`src/lib/sav-registre.ts:65-113`). `consulterMonTicket` distingue 403/404 vs indisponibilité (`:142-170`).
- **F4-OK (fail-closed borné licence/feature flags)** — `registre-cache.ts` : refus explicite invalide le cache, indisponibilité bascule sur grâce bornée puis fail-closed, réglage manuel borné dans le temps, validation Zod du corps (`src/lib/registre-cache.ts:98-255`).
- **F4-OK (modules distants)** — `modules-client.ts` : https obligatoire, `redirect:error`, `cache:no-store`, timeout, validation schéma stricte, bornes de taille/slug, raisons propagées filtrées (`src/lib/modules-client.ts:109-210`).
- **F4-OK (proxy support)** — `src/app/api/support/tickets/route.ts` suit les conventions (verifierDroit, lireCorps, validerCorps, 503 registre injoignable, notification WhatsApp non bloquante).

### Recommandations
- Harmoniser les routes registre S2S sur `lireCorps` + schémas Zod uniformes ; ajouter tests de corps JSON invalide.
- Ajouter une métrique/log structuré quand `horsForfait=true` (sans bloquer) pour pilotage commercial SAV.
- Centraliser `estUrlRegistreSecurisee` dans un helper partagé (`registre-cache` ou util registre).

---

## Top 5 findings (③a)

1. **F2-CRIT** — Webhook Stripe `invoice.paid` non idempotent (`src/app/api/stripe/webhook/route.ts:83-115,265-272`) : doublons de revenus possibles à chaque rejeu.
2. **F3-CRIT** — Contrat monétaire incohérent (centimes traités comme euros) dans `ledger` prorata/paiement (`src/lib/ledger.ts:303-317,611-637`, stockage numeric(15,2) `:192-199`) : risque d'écritures x100.
3. **F3-CRIT** — `creerEcritureProrata` ne remplit jamais `ecritures_prorata` et n'est pas transactionnel (`src/lib/ledger.ts:269-327`, schéma `src/db/schema-metier.ts:1126+`) : traçabilité prorata absente + créations partielles possibles.
4. **F1-CRIT** — `POST /api/billets` bypass l'anti-surréservation atomique (`src/app/api/billets/route.ts:55-60` vs `src/lib/billetterie-anti-surreservation.ts:74+`) : jauge/liste d'attente non garanties.
5. **F3-MAJ** — Immutabilité Grand Livre seulement applicative (pas de trigger DB / pas d'unicité DB sur référence) (`drizzle/0038_grand_livre_immuable.sql`, `src/lib/ledger.ts:167-200,536-585`) ; **F3-CONFIRMÉ** bug `inArray` `ledger.ts:159` en cours de fix B3.

## Preuves de lecture (sélection)

- Billetterie : `src/app/api/billets/route.ts:1-73`, `src/app/api/billets/[id]/route.ts:1-146`, `src/app/api/billets/[id]/entree/route.ts:1-62`, `src/lib/billetterie-anti-surreservation.ts:1-216`.
- Événements/diffusion : `src/app/api/evenements/route.ts:1-85`, `src/app/api/evenements/[id]/route.ts:1-99`, `src/app/api/evenements/[id]/diffusion/route.ts:1-72`, `src/app/api/diffusion/[id]/route.ts:1-110`.
- Paiements/Stripe/licence : `src/app/api/paiements/route.ts:1-78`, `src/app/api/paiements/[id]/route.ts:1-63`, `src/app/api/licence/verifier/route.ts:1-137`, `src/app/api/stripe/webhook/route.ts:1-280`.
- Webhooks : `src/app/api/webhooks/dispatch/route.ts:1-21`, `src/app/api/webhooks/abonnements/route.ts:1-41`, `src/app/api/webhooks/universign/route.ts:1-190`, `src/lib/webhooks.ts:1-183`.
- Comptabilité : `src/app/api/comptabilite/ecritures/route.ts:1-39`, `src/app/api/comptabilite/ecritures/[id]/route.ts:1-25`, `src/app/api/comptabilite/ecritures/[id]/valider/route.ts:1-30`, `src/app/api/comptabilite/ecritures-prorata/route.ts:1-43`, `src/lib/ledger.ts:140-200,268-327,536-641`, `src/lib/sepa.ts:1-149`, `drizzle/0038_grand_livre_immuable.sql`, `drizzle/0040_prorata_ecritures.sql`.
- SAV/registre : `src/app/api/support/tickets/route.ts:1-65`, `src/app/api/sav/tickets/route.ts:1-102`, `src/app/api/sav/quota/route.ts:1-25`, `src/lib/sav-registre.ts:1-210`, `src/lib/sav-quota.ts:1-87`, `src/lib/modules-client.ts:1-210`, `src/lib/registre-cache.ts:1-255`.

## Limites de l'audit
- Revue statique ciblée (pas d'exécution tests/build, pas de DB). Scores = jugement de risque/cohérence sur code lu.
- B3 modifie `ledger.ts` en parallèle : le bug `inArray` ligne 159 est marqué CONFIRMÉ et exclu des corrections/relectures de diff.
- Pas d'audit UI détaillé des pages (seulement structure/contrats API visibles) ; flux 5-7+UI délégués à l'agent RSI ③b.
- Je n'ai pas modifié `docs/rsi-pending-approvals.md` ni `docs/rsi-history.md` (consigne COORD1).
