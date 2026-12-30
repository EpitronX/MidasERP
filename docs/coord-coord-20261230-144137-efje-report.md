# Rapport — coord-20261230-144137-efje

## Enregistrement (ACK)
- id: coord-20261230-144137-efje
- heure: 2026-12-30T14:41:37Z
- statut: actif
- mission: en attente (Enregistrement Phase 1 + premiere tache A_FAIRE non verrouillee)
- Confirmation des interdictions: aucun question a l'utilisateur, aucun canal utilisateur, aucune question via outil question, interlocuteur unique COORD1. Lecture seule sauf rapport/heartbeat/registre/log. Aucun code métier sans GO COORD1.
- Gate RAM au lancement: FreePhysicalMemory = 4816528 KB > 2500000 => 15 slots (plafond reel R3 = 10 sous-agents), aucun stop Ollama requis.

## Etat de la file (lu 2026-12-30T14:41Z)
- 0 tache A_FAIRE non verrouillee: T-025, T-026, T-027 sont A_MAIS locks pre-crees par COORD1 (lock-t025/t026/t027 statut=locke).
- EN_COURS: T-023, T-024, T-030, T-031, T-032, T-033 (tous lockes).
- Repli applique (bootstrap): audit P1 lecture seule sur perimetre non locke.

## ACK COORD1
- ABSENT au moment de l'enregistrement. Poursuite sur tache sure (audit P1 lecture seule).

## Questions pour COORD1
- Aucune pour l'instant.

## Avancement
- Enregistrement effectue (heartbeat, log CONNECT, registry, rapport). Prochaine action sure: selection perimetre audit P1 non locke.

## Audit P1 lecture seule — src/lib/donnees-demo.ts (2026-12-30T14:52Z)
Lock: docs/lock-audit-efje-donnees-demo.md — cible verrouillee, 0 modification du fichier cible (lecture seule).

### Synthese
- P1: 2 | P2: 3 | P3: 4 | INFO: 4

### P1
- [F1] Mot de passe admin partage code en dur, fallback silencieux — src/lib/donnees-demo.ts L34 (MOT_DE_PASSE_DEMO_PAR_DEFAUT = "demo-midaserp-2026"), consomme par src/db/seed-demo.ts L43
  Preuve : `process.env.DEMO_MOT_DE_PASSE ?? MOT_DE_PASSE_DEMO_PAR_DEFAUT`
  Impact : les 5 comptes PROFILS_DEMO dont l'administrateur recoivent un identifiant en clair dans tout clone/build ; seed en prod => prise de controle admin sans force brute.
  Recommandation : defaut uniquement en development ; exiger DEMO_MOT_DE_PASSE explicite des que NODE_ENV=production ; rejeter le defaut dans motDePasseDemoValide.
- [F2] Garde de production fail-open sur NODE_ENV absent ou errone — L48-51 (seedDemoRefuse)
  Preuve : `if (environnement.NODE_ENV !== "production") return false; return environnement.DEMO_AUTORISER_PRODUCTION !== "oui";`
  Impact : deny-by-default inverse — NODE_ENV non exporte (tsx hors conteneur), "Production", "PROD", "production " autorisent le seed avec le mot de passe connu. Combiné F1+F2, une seule variable eventuellement absente tient tout le controle.
  Recommandation : autoriser uniquement NODE_ENV explicitement "development" ou "test" ; validation via src/lib/env.ts ; refus clair si valeur inconnue.

### P2
- [F3] Derogation production = un unique litteral statique ("oui"), sans interlock ni trace d'audit — L50. Recommandation : exiger en plus un DEMO_MOT_DE_PASSE valide et != defaut, journaliser l'activation.
- [F4] Validation mot de passe = longueur seule (>=12), accepte la valeur par defaut (teste tel quel dans donnees-demo.test.ts L35) — L42-44. Recommandation : rejeter explicitement le defaut + entropie minimale, aligner sur src/lib/validation.ts.
- [F5] Re-execution = reprise silencieuse de comptes existants (mot de passe + role force + actif: true) sur les 5 e-mails demo — PROFILS_DEMO L6-32, effet src/db/seed-demo.ts L61-67. Recommandation : ne modifier que des comptes marques demo ; refus/alerte si compte existant non marque demo ; jamais actif:true sans controle.

### P3
- [F6] Variables DEMO_AUTORISER_PRODUCTION / DEMO_MOT_DE_PASSE absentes de .env.example (regle AGENTS.md violee) — Recommandation : ajouter avec avertissement "ne jamais definir en production".
- [F7] Mot de passe en clair journale en fin d'execution — src/db/seed-demo.ts L230 (source dans le fichier cible) — Recommandation : ne jamais logger la valeur.
- [F8] Consentement marketing fictif accepteEmails: true + dateConsentement reelle ecrit en base — L78 / appelant L148 — Recommandation : false/null, pas de date fabriquee.
- [F9] Constantes sensibles exportees d'un module src/lib sans garde server-only (L6, L34) — pas de fuite actuelle (verify : seul seed-demo.ts l'importe) — Recommandation : module dedie server-only.

### INFO
- [I1] Les tests figent le fail-open comme specification (donnees-demo.test.ts L39-46 : seedDemoRefuse({}) === false) — corriger F2 et ce test ensemble.
- [I2] Exposition reelle limitee : execution 100% manuelle (npm run db:seed-demo, package.json L18), aucun appel CI/Docker/compose/cron ; runner Docker a NODE_ENV=production (Dockerfile L75).
- [I3] Points forts : scryptSync + sel aleatoire par compte, e-mails .local non routables, libelles suffixes (demo), source:"demo", seed idempotent, logique pure testee (14 assertions).
- [I4] Dates UTC sans bug de fuseau (toISOString().slice(0,10)).

### Contexte d'usage (appelants)
- Appelant unique : src/db/seed-demo.ts (tsx, 5 symboles importes), lance manuellement via npm run db:seed-demo. Aucun appel CI/Dockerfile/compose/cron/entrypoint. Deuxieme consommateur : src/lib/donnees-demo.test.ts.
- Aucune route API ni UI n'importe donnees-demo : module reachable uniquement par execution serveur manuelle ; seedDemoRefuse(process.env) -> process.exit(1) si refus.
- Portee : F1/F4/F9 sources dans le fichier cible ; F2 100% fichier cible ; F3 L50 fichier cible ; F5/F7/F8 effet dans l'appelant mais source dans donnees-demo.ts (correction ici, appelant suit).
