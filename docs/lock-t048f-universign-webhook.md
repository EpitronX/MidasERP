# Lock — T-048f (P1-C13 webhook Universign)

- id / owner : coord-20261230-015321-2983
- tâche : T-048f — fix P1-C13 (chemin public sans débit, corps non borné, fetch JWKS non borné / sans cache)
- cibles (fichiers seuls, modification autorisée) :
  - `src/app/api/webhooks/universign/route.ts` — rate-limit `estLimite` clé IP (429), `request.text()` borné (content-length → 413 puis taille réelle → 413), réponses 502/500 JSON sans rétropropagation prestataire
  - `src/lib/universign-webhook.ts` — `AbortSignal.timeout` sur le fetch JWKS, borne de taille du document JWKS, validation zod de l'en-tête JWS, cache JWKS différé (TTL) ; aucune rétropropagation du message d'erreur du prestataire
- tests colocalisés : `src/lib/universign-webhook.test.ts` + `src/app/api/webhooks/universign/route.test.ts` (preuve : timeout JWKS + 429)
- exclus : `src/lib/universign.ts` (lock T-043 actif), `src/lib/limiteur.ts` (lock T-024 — import de son API publique uniquement, aucun fichier modifié), zones interdites de la mission
- verrou concurrent observé (signalé, non résolu ici) : `docs/lock-t048f-webhooks-universign-route.md` (owner `coord-20261230-014927-l79q`, 18:37:01) cite la même route — GO COORD1 reçu pour T-048f sur ces deux cibles
- horodatage : 2026-12-30T18:45:00+01:00
- statut : libéré — 2026-12-30T19:40:00+01:00 (T-048f réattribuée à l79q par arbitrage COORD1 21:00Z ; aucun commit effectué par 2983)
- renouvellement exigé sous 15 min par COORD1 — périmètres distincts validés (2983=lib, l79q=route)
- mission : T-048f (fix P1 ; QA dans un thread séparé, aucun commit ici)
- rapport : docs/coord-coord-20261230-015321-2983-report.md
