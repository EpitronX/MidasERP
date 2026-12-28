# Handoff coordinateurs — Phase 1 (2026-12-28)

## Règles absolues
- Orchestrateur pur: déléguer via `subagent` uniquement (pas d'édition/lecture directe).
- 1 thread = 1 fichier/module cible. Jamais 2 agents sur le même fichier en même temps.
- Mémoire avant lots lourds: `Get-CimInstance Win32_OperatingSystem | Select FreePhysicalMemory,TotalVisibleMemorySize` (ou wmic). >2 500 000 KB parallèle; 1 300 000–2 500 000 séquentiel; <1 300 000 1 thread + `ollama stop qwen2.5-coder:14b-instruct-q3_K_M` + alerte.
- Tech locaux qwen: 1 seul fichier/module par appel; si échec outil -> bascule @architect.
- Pas de questions bloquantes pendant absence utilisateur (retour estimé voir `docs/phase1-autonomie-8h.md`).
- Aucun changement code métier sans GO explicite. Aucun push sur `main`. Commits atomiques autorisés.
- Pas d'interruption des threads en cours.

## État git
- Branche de travail: `audit/phase1-2026-12-28` (poussée sur origin). Ne pas push `main`.
- Fichiers bruit à ne pas commiter: `FIX_REPORT.md`, `next-env.d.ts`, `null`, `stderr.txt`, `stdout.txt`, `tsconfig.tsbuildinfo`, `scripts/*.diff`.

## Déjà fait
- QA locale: lint/tests/typecheck/build PASS. Checks `check:env/migrations/api` PASS (warnings env attendus).
- Docs/checks/scripts Phase 1 commités.
- Audits routes lots 1-20 + synthèse en cours/commités (voir `docs/phase1-constats-securite-routes-*.md`, `docs/phase1-synthese-audits-routes-2026-12-28.md`).
- État courant: `docs/phase1-etat-courant.md`.

## Risques GO code requis
- `api/brevo/reserver-envoi`: comparaison clé non timing-safe + 500 nommant env.
- `api/stripe/webhook`: idempotence incomplète.
- `api/store/modules/[slug]/activer`: POST public sans auth/RBAC.
- `api/push/abonnement`: pas verifierDroit; DELETE non scopé userId (IDOR potentiel).
- Design conteneur->registre à confirmer: `store/modules/mes-abonnements`, `licence/verifier`, `sav/tickets*`, `store/modules/[slug]/executer`.

## Travail autonome autorisé (sans GO)
- Audits lecture seule routes restantes, consolidation docs lots, commits atomiques, push branche audit.
- Mise à jour docs état/synthèse.
- Vérifs QA/checks non destructives.

## Protocole coordination 2 coordinateurs
- Avant d'agir: lire ce fichier + `docs/phase1-etat-courant.md` + derniers `git log --oneline -5`.
- Se répartir par familles de routes/fichiers distincts; annoncer cible via nouveau doc `docs/phase1-lock-<nom>.md` (1 fichier = 1 lock).
- Ne pas modifier un fichier locké par l'autre. Supprimer lock après commit.
- Pas de commit parallèle: séquencer commits (un seul agent git à la fois).

Rien d'autre.