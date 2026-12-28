# Synthèse API publique v1 — 2026-12-28

## Pattern observé (conforme)
- Auth: `verifierDroitApiV1(request, "<ressource>", "lecture|ecriture")` en entrée; refus retourné tel quel.
- Lecture liste: `analyserRequeteListe(...)` avec `trisAutorises/triParDefaut/champsAutorises`; erreurs via `reponseProbleme` (RFC 7807).
- Curseur: validation explicite date invalide => 400 sur certaines routes.
- Écriture: `request.json()` try/catch => 400 "Corps JSON invalide"; `validerCorps(schema, corps)` => 400 "Corps invalide".
- Réponses: enveloppe liste / 201 sur création; webhooks déclenchés sur créations (ex. billets).

## Routes vérifiées
- `public/v1/evenements` GET/POST
- `public/v1/contacts` GET
- `public/v1/billets` GET/POST
- `public/v1/lieux` GET
- `public/v1/demandes-amelioration` POST (jeton requis, scope non exigé par design)

## Routes v1 non trouvées
- `public/v1/questionnaires`, `public/v1/reservations`, `public/v1/stock`, `public/v1/disponibilites`.
