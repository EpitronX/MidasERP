# Rapport coordinateur enfant — coord-20261229-233815-a7b2

- horodatage: 2026-12-29 23:38:15 (slot ouvert) / clôture 2026-12-29 23:39:00
- id: coord-20261229-233815-a7b2
- statut: terminé
- branche: phase-2-conception-design
- ACK: ID enregistré, heartbeat créé (`docs/heartbeat-coord-20261229-233815-a7b2.md`), ligne registre ajoutée (`docs/coord-registry.md`), ligne CONNECT ajoutée (`docs/coord-log.md`)
- interdictions confirmées: aucune question à l'utilisateur, aucun canal utilisateur, outil `question` jamais utilisé, interlocuteur unique COORD1
- ACK COORD1: non requis (slot autonome, aucune tâche A_FAIRE prise)
- zones interdites évitées: contacts, documents, prospection, support, webhooks, vitrine
- RAM gate: FreePhysicalMemory=1467100 Ko (>1300000) → pas de restriction agent unique

## Tâche prise
Aucune tâche `A_FAIRE` non verrouillée dans `docs/coord-tasks.md` (T-001..T-003, T-006, T-008, T-009 = FAIT ; T-004/T-005 = BLOQUÉ zones interdites ; T-007 `src/lib/auth.ts` EN_COURS/verrouillé par coord-20261229-120800-b4e1 ; T-010 `src/app/api/store/panier/commander/route.ts` EN_COURS/verrouillé par coord-20261229-143000-xyz1).
→ Conformément au bootstrap : audit lecture seule P1 sur périmètre non verrouillé hors zones interdites.
Cible: `src/lib/autorisation.ts`. Lock précédent `docs/lock-audit-autorisation-ts.md` (coord-20261229-153000-q7z2, libéré 09:24) réclamé par ce slot à 23:38:15, statut=locké.

## Audit P1 lecture seule — TERMINÉ
Fichier cible: `src/lib/autorisation.ts` (329 lignes, lu en entier, aucune édition).

### Matrice / estAutorise (droits par table × rôle × droit)
- `MATRICE`: `Record<string, Partial<Record<Role, Droit[]>>>` deny-by-default.
- `estAutorise(role, table, droit)` = `MATRICE[table]?.[role]?.includes(droit) ?? false`.
  - Table absente de la matrice → `undefined ?? false` → refus (fail-closed). Toute nouvelle table doit être ajoutée explicitement, sinon tout y est refusé : aucun risque d'ouverture accidentelle.
  - Rôle inconnu (cast `session.role as Role` non validé) → `matrice[table][inconnu]` = `undefined` → refus. Aucun élévation de privilège possible par rôle forgé.

### verifierDroit (gate appelé en tête de chaque route API)
- `obtenirSession(request)` lit le cookie `session`, délègue à `verifierJetonSession` (src/lib/auth.ts).
- Pas de session → 401 `{"error":"Non authentifié"}`.
- Pas le droit → 403 `{"error":"Non autorisé"}`.
- Messages génériques : aucune fuite du nom de table, du rôle ou du droit refusé.
- Retour `NextResponse | null` ; convention AGENTS.md : `const refus = verifierDroit(...)` puis `if (refus) return refus`.

### API publique (jeton Bearer, pas de session)
- `obtenirJetonApiPublique`: vérifie Ed25519 via `verifierJetonApiPublique`, puis `jeton.clientId !== process.env.CLIENT_ID` → null si mismatch (isolement conteneur, pattern D13 `/api/licence/verifier`).
- La comparaison clientId intervient après vérification de la signature : un jeton ne peut pas être forgé avec un clientId étranger, donc pas de contournement par ce chemin.
- `estAutoriseParScope`: `scopes.includes(\`${table}:${droit}\`)`, liste fermée dans `src/lib/api-publique-scopes.ts` (auditée, 0 P1).

### Rôles particuliers (conformes AGENTS.md)
- `artiste`: aucun droit table-wide dans la matrice ; accès scopé par ligne via `/api/moi/*` (jointure `utilisateurs.artiste_id`).
- `editeur`: équipe MIDAS, non assignable via l'UI ; présent uniquement sur `erreursApplication` et `demandesAmelioration` (écriture ouverte à tous rôles authentifiés, lecture/traitement réservés à editeur).
- `pilotage`: lecture seule sur les tables statistiques/KPI.

### Constats P1
**Aucun P1 bloquant de contournement d'autorisation n'est constaté.** La matrice est deny-by-default, fail-closed pour les tables manquantes, les erreurs sont génériques, l'isolement clientId est présent pour l'API publique, et les rôles sensibles (`artiste`, `editeur`) respectent la matrice.

### Constats P2 / information (sans correction, GO requis si action)
1. Sécurité reposant sur la convention : `verifierDroit` doit être appelé en tête de chaque route ; ce fichier n'enforce pas l'appel (défaut de convention possible sur une nouvelle route, pas un défaut du module). Hors périmètre d'une correction ici.
2. `session.role as Role`: cast non validé, inoffensif grâce au fail-closed (rôle inconnu → refus).
3. Pas de rate-limiting / protection brute-force dans ce module (géré hors périmètre).
4. La force de la session (cookie `session`, HMAC, 12 h) relève de `src/lib/auth.ts` (audité séparément, T-007 EN_COURS, non touché par ce slot).

### Conclusion
Aucun P1. Aucun changement de code appliqué (audit strictement lecture seule). Aucun GO COORD1 requis, aucune QA build, aucun commit.

## Prochaine action sûre
Slot clôturé : lock libéré, heartbeat/registre passés en statut terminé, rapport consigné. Aucun suivi nécessaire sauf consigne COORD1.

## Questions pour COORD1
Aucune.
