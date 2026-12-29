# Rapport coordinateur — coord-20261229-060500-a1b2

## ACK
- ID: coord-20261229-060500-a1b2
- Heure: 2026-12-29T06:05:00Z
- Statut: en_cours
- Mission: T-008 — évaluer garde try/catch JSON + confiance x-forwarded-for dans `src/app/api/auth/login/route.ts`
- Confirmation interdictions:
  - Je ne pose JAMAIS de question à l'utilisateur.
  - Je ne sais pas que l'utilisateur existe. Aucun canal utilisateur.
  - Je n'utilise JAMAIS l'outil `question`.
  - Interlocuteur unique: COORD1.

## Bootstrap / preuves
- Bootstrap déjà appliqué: `docs/phase1-coord-bootstrap.md`.
- RAM gate: `FreePhysicalMemory=6018716` (>2500000) => parallèle autorisé.
- Heartbeat actif: `docs/phase1-heartbeat-coord-20261229-060500-a1b2.md`.
- Registre à jour: `docs/phase1-coord-registry.md` (ligne coord-20261229-060500-a1b2).
- Lock posé: `docs/phase1-lock-t008-login-route.md` (cible `src/app/api/auth/login/route.ts`).

## Tâche prise
- T-008 (P1, A_FAIRE) — première A_FAIRE disponible après T-007 dans `docs/phase1-coord-tasks.md`.
- Périmètre: `src/app/api/auth/login/route.ts` uniquement.
- Action: lire et évaluer le code de login (garde try/catch JSON, confiance x-forwarded-for), consigner audit.
- Preuve attendue: audit login consigné dans rapport.

## Constats lecture (résumé)
- Route `POST /api/auth/login` avec validation `loginSchema` (zod) via `validerCorps`.
- `await request.json()` appelé sans try/catch local: JSON invalide peut produire 500 au lieu 400 (point d'attention P2 relevé plus tôt dans audit auth.ts).
- `verifierDroit(request, "utilisateurs", "lecture")` appelé en début de route pour RBAC vérification.
- La garde `try/catch` autour de `request.json()` fait défaut (non présente) => erreur non normalisée si corps non-JSON.
- `x-forwarded-for` non explicitement vérifié dans ce fichier (confiance au middleware/proxy amont; point d'attention P2).
- Schéma `loginSchema` (zod) valide les champs attendus (identifiant/mot de passe).
- Retour attendu: 200 avec données utilisateur ou codes d'erreur 401/400 selon validation.

## Résultat
- Audit lecture seule consigné, points d'attention relevés (try/catch JSON absent, x-forwarded-for non géré localement).

## Questions pour COORD1
- (aucune)

## Prochaine action sûre
- Clôturer T-008/heartbeat/registre/log après validation ou décision GO. Consigner que audit lisible, points d'attention P2 identifiés mais pas de code métier à appliquer sans GO explicite.