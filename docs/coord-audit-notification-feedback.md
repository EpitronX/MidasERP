# Rapport d'audit — zone notification/feedback (VAGUE A, lecture seule)

- Agent : sous-agent audit (générique), session enfant de COORD1
- Date : 2026-12-30
- Branche : `phase-2-conception-design` (vérifiée : `git branch --show-current`)
- Périmètre demandé : `src/lib/notification-feedback.ts` + routes d'appel + `src/components/bouton-feedback.tsx`
- **Statut final : STOP — LOCK DÉTECTÉ** (aucun contrôle technique livré, aucun commit)

---

## 1. Contrôles préalables (FAITS)

### Contrôle mémoire (R2)

- `wmic OS get FreePhysicalMemory /Value` → `FreePhysicalMemory=8523620` KB (~8,5 Go) ≥ 1 300 000 KB → **OK, poursuite autorisée**.

### Périmètre repéré (glob)

- `src/lib/notification-feedback.ts` (existe)
- `src/lib/notification-feedback.test.ts` (test colocalisé présent — existence confirmée, contenu non audité)
- `src/app/notifications/preferences-notifications.tsx`
- `src/app/notifications/mentions-notifications.tsx`
- `src/components/bouton-feedback.tsx`

### Contrôle des locks — **VERDICT : LOCKÉ → STOP**

Deux fichiers `docs/lock-*.md` mentionnent le périmètre :

1. **`docs/lock-t053b-notification-feedback-timeout.md`** (pertinent) :

   ```
   - Fichier cible: src/lib/notification-feedback.ts
   - début: 2026-12-30T21:20:24+01:00
   - statut: locké
   ```

   → **lock `statut: locké` sur la cible exacte de mon périmètre** → consigne d'arrêt appliquée.

2. `docs/lock-t048h-audit-d37d292e.md` (non bloquant) :
   - cible = `src/app/api/public/demandes-amelioration/route.ts`, `statut : libéré — audit livré`
   - `src/lib/notification-feedback.ts` n'y figure qu'en « contexte lu ».

Recoupement git du lock bloquant :

- `git status --porcelain` → `?? docs/lock-t053b-notification-feedback-timeout.md` (fichier non tracké, créé localement aujourd'hui)
- `git log -1` sur ce fichier → aucune sortie (jamais committé)
- `git branch --show-current` → `phase-2-conception-design`

Le lock est donc bien actif sur la session/COOR en cours (horodatage début : 2026-12-30T21:20:24+01:00), même s'il n'est pas encore versionné.

---

## 2. Constats P1/P2/P3

**Aucun.** Les contrôles techniques (PII/consentement, envoi/dégradation, `verifierDroit`, injection HTML, rate-limit, validation zod, tests) **n'ont pas été exécutés** : la règle d'arrêt sur lock `statut=locké` prime. Aucun grep concluant, aucun `git show` d'écart, donc aucun verdict de fond.

Zones non auditées (à reprendre après libération du lock) :

- `src/lib/notification-feedback.ts` (contenu du message, variables d'env Brevo/web-push, quota)
- Routes d'appel (à localiser : `src/app/api/**/feedback*`, `notifications*`, `demandes-amelioration*`)
- `src/components/bouton-feedback.tsx` (double-clic / rejeu)
- Rendu du contenu de feedback (échappement `src/lib/texte-riche.ts`)
- `src/lib/notification-feedback.test.ts` (existence OK, couverture non vérifiée)

---

## 3. AUCUN COMMIT

- Aucune modification sous `src/**`, aucun commit, aucun lint/build/test, aucun fichier du bus (tasks/registry/log/locks) touché.
- **Unique fichier écrit : `docs/coord-audit-notification-feedback.md`** (celui-ci).

---

## 4. RISQUES

- **R1 (process)** : le lock T-053b (`statut: locké`) vise exactement `src/lib/notification-feedback.ts` ; un audit parallèle sur ce fichier créerait une collision avec la tâche T-053 en cours (règle R1/R4 du coordinateur).
- **R2 (couverture)** : la zone notification/feedback reste non couverte par l'audit P1 (elle est d'ailleurs listée en zone non couverte, §3.2.8 de la synthèse P1 v2) tant que le lock n'est pas libéré.

---

## 5. PROCHAINE ACTION

Attendre que COORD1 (ou le détenteur T-053) libère `docs/lock-t053b-notification-feedback-timeout.md` (passage en `statut: libéré` avec horodatage), puis relancer un audit identique sur le même périmètre. Aucune action de code à mener d'ici là.

---

## 6. QUESTIONS POUR COORD1

1. Le lock T-053b est-il encore actif côté détenteur, ou peut-il être marqué `libéré` pour me permettre de poursuivre l'audit lecture seule ?
2. Dois-je attendre la fin de T-053, ou auditer en parallèle un périmètre élargi excluant `notification-feedback.ts` (ex. uniquement les routes d'appel, si COORD1 le juge non couvert par le lock) ?
3. Le lock étant non tracké (`??`), souhaitez-vous que je le signale au détenteur T-053 pour versionnage ?

---

---

# Relance post-lock (VAGUE A, GO accordé) — 2026-12-30

- Agent : sous-agent audit relance, session enfant de COORD1 (modèle `opencode-go/mimo-v2.6-flash`)
- Branche : `phase-2-conception-design` (HEAD `a1a6534`), lecture seule stricte
- **Statut final : AUDIT LIVRÉ — 1× P1, 1× P2, 4× P3 — AUCUN COMMIT**
- La section STOP d'origine ci-dessus est conservée à titre d'historique.

## 7. Contrôles préalables (FAITS)

### Contrôle mémoire (R2)

- `wmic OS get FreePhysicalMemory /Value` → `FreePhysicalMemory=8730020` KB ≥ 1 300 000 KB → **OK, poursuite autorisée**.

### Étape 0 — Recontrôle des locks (FAIT)

- `glob docs/lock-*.md` + `grep "statut: locké"` → **2 locks encore `locké`**, aucun couvrant le périmètre :
  1. `docs/lock-t025-migration-doublon-0022.md` (owner COORD1, horodaté 2026-12-30T20:38:35Z) → cible `drizzle/0022_*.sql` + `drizzle/meta/_journal.json` — hors périmètre ;
  2. `docs/lock-audit-4b17-page-echanges-liste.md` (horodaté 2026-12-30 21:55 locale) → cible `src/app/echanges/page.tsx` — hors périmètre.
- Locks du périmètre, relus intégralement :
  - `docs/lock-t053b-notification-feedback-timeout.md` → `statut : libéré (finalisé)` — cible `src/lib/notification-feedback.ts` ;
  - `docs/lock-t053.md` → `statut : libéré` (libéré le 2026-12-30T21:22:46Z) — cible idem + test.
- **VERDICT : zone libérée → poursuite de l'audit autorisée** (état conforme à l'attendu COORD1).

### Périmètre audité (glob + grep)

- `src/lib/notification-feedback.ts` (+ `git show` recoupements)
- `src/lib/notification-feedback.test.ts`
- Routes appelantes directes (grep `notification-feedback`) : `src/app/api/public/demandes-amelioration/route.ts` (+ `route.test.ts`), `src/app/api/public/v1/demandes-amelioration/route.ts`
- Contexte : `src/components/bouton-feedback.tsx`, `src/app/retours-utilisateurs/page.tsx`, `src/lib/autorisation.ts` (MATRICE), `src/lib/validation.ts`, `src/lib/limiteur-api-publique.ts`
- Hors périmètre (aucun appel direct) : `src/app/notifications/preferences-notifications.tsx`, `mentions-notifications.tsx`.

## 8. Ce que le commit 297a829 a réellement livré (recoupé par `git show`)

`git show 297a829 --stat` → 4 fichiers : `docs/conflits.md`, `docs/coord-status.md`, `src/app/api/public/demandes-amelioration/route.test.ts` (+57), `src/app/api/public/demandes-amelioration/route.ts` (+20). **Ne touche PAS `src/lib/notification-feedback.ts`.** Contenu (diff lu) :

1. GET : 401 `{ error: "Non authentifié"`} distinct de 403 `{ error: "Non autorisé" }` (convention `verifierDroit`) ;
2. GET : `LIMITE_LISTE = 100` bornant la liste (`.limit(100)` après le tri) ;
3. 3 tests ajoutés (401, 403 avec appel `estAutorise(role, "demandesAmelioration", "lecture")`, bornage `limit(100)`) + mock de chaîne select « thenable ».

`git merge-base --is-ancestor 297a829 HEAD` → exit 0 : commit bien sur `phase-2-conception-design`.

**Écart majeur constaté (voir P1-1)** : le fix **timeout** T-053b (`AbortSignal.timeout`) n'est **dans AUCUN commit** — `git log --all --oneline -- src/lib/notification-feedback*.ts` ne renvoie que `d3aef8c` (commit d'origine, 27 déc., sans timeout : `git show d3aef8c:src/lib/notification-feedback.ts | grep AbortSignal` → vide ; `git show HEAD:... | grep signal` → vide).

## 9. Constats P1/P2/P3 (chaque écart recoupé par `git show` / `git diff`)

### P1-1 — Fix timeout T-053b **non committé** alors que le lock est « libéré (finalisé) » et T-053 annoncé FAIT

- **Preuve** : `git status --porcelain -- src/lib/notification-feedback*` → ` M src/lib/notification-feedback.test.ts` + ` M src/lib/notification-feedback.ts` (modifiés non commités) ; `git diff` montre exactement l'ajout : const `DELAI_APPEL_BREVO_MS = 10_000` (notification-feedback.ts:21), `signal: AbortSignal.timeout(DELAI_APPEL_BREVO_MS)` (ligne 82) et le bloc de tests « T-053 — timeout de l'appel Brevo » (test:70-118) ; `git show 297a829 --stat` → le commit n'y touche pas ; `git show HEAD:src/lib/notification-feedback.ts | Select-String "signal"` → aucune sortie.
- **Le fix lui-même est correct** : délai constant documenté 10 s, `AbortSignal.timeout` borne aussi la lecture du corps (commentaire lignes 15-20), tout est dans le `try`/`catch` (jamais propagé, D13), 2 tests dédiés (signal transmis + timeout avalé avec spy `console.error`).
- **Risque** : perte du travail au prochain `git checkout/clean`, CI (`lint → test → build`) **n'a jamais validé cette version**, et le statut « T-053 = FAIT » est prématuré tant que ce n'est pas committé.
- **Classement P1 (intégrité de la livraison)**, pas un défaut de code.

### P2-1 — Réponses Brevo non-OK (`4xx/5xx`) totalement ignorées : zéro observabilité d'un échec permanent

- **Ligne exacte** : `src/lib/notification-feedback.ts:69-83` — `await fetch(...)` sans lecture de `res.ok` ni `response.status`, puis `catch` (84-89) qui ne peut donc jamais se déclencher sur un refus Brevo (clé invalide, quota dépassé, payload rejeté) : le fetch ne throw que sur erreur réseau/timeout.
- **Preuve** : `git diff` (HEAD→travail) n'ajoute aucun contrôle `ok` ; `git show HEAD:src/lib/notification-feedback.ts` non plus (diff limité à `signal:`) — l'écart est donc présent dans les deux versions, pas un artefact de mon grep.
- **Impact** : une `BREVO_CLE_API_TRANSACTIONNEL` expirée/incorrecte = notification muette à vie, indistinguable d'un succès. Incohérent avec le même fichier qui logue pourtant les échecs réseau (`console.error` :85). La dégradation silencieuse D13 (jamais de 500) reste respectée : il s'agit d'ajouter un `console.error` sur `!res.ok`, pas de lever une erreur.

### P3-1 — PII dans la notification : nom + e-mail + message intégraux, sans masquage ni mention de consentement

- **Lignes exactes** : `src/lib/notification-feedback.ts:44-46` (`De : ${auteurNom} (${auteurEmail ?? "e-mail inconnu"})`) et `:53` (titre dans le sujet) ; appelant `src/app/api/public/demandes-amelioration/route.ts:120-136` (relit `utilisateurs.nom/email` pour l'auteur de session).
- **Preuve** : contenu présent dans `git show HEAD:src/lib/notification-feedback.ts` (inchangé par le diff) — donc comportement d'origine `d3aef8c`.
- **Atténuation** : destinataire unique et interne (`FEEDBACK_EMAIL_DESTINATAIRE`, env only), corps en texte brut, canal déjà connu de Brevo ; la page `/retours-utilisateurs` (editeur) n'affiche que nom+rôle **sans e-mail** (page.tsx:72-74) → incohérence de traitement à trancher. Le pattern `erreurs.ts:187` (`assainirMessageErreur`) vise les messages stockés/exposés par API, chaîne différente ici — pas un manquement au pattern, mais un masquage optionnel à arbitrer.
- **Consentement** : le dialogue (`bouton-feedback.tsx:65`) dit seulement « transmis à l'équipe » ; aucune mention que nom+e-mail sont joints. Données déjà en base (`utilisateurs`), réutilisation interne uniquement → risque RGPD faible, P3.
- Aucun autre destinataire forçable : `to`/`sender` ne lisent que l'env (`notification-feedback.ts:66-67,78`) — contrôle « forcer l'envoi ailleurs » → **conforme**.

### P3-2 — Sujet/contenu : sauts de ligne possibles dans `titre`, pas d'assainissement dédié

- `src/lib/validation.ts:445` : `titre: z.string().trim().min(1).max(200)` — `.trim()` zod ne retire que les bords : un `titre` contenant `\r\n` interne passe et finit dans `subject` (`notification-feedback.ts:53`).
- **Preuve** : `git show 297a829` et `git diff` ne modifient ni le schéma ni le corps — écart présent dans les deux versions.
- Non exploitable en injection d'en-tête SMTP (envoi en JSON API Brevo, pas de dialogue SMTP brut) et `textContent` est du texte brut (aucune injection HTML possible dans le mail) ; l'antispam de fond est le rate-limit. P3 : assainir les sauts de ligne du titre resterait plus propre.

### P3-3 — Pas d'idempotence/dédup : un retry réseau crée une 2e ligne + un 2e e-mail

- Double-clic : **protégé côté UI** (`bouton-feedback.tsx:93` : `disabled={etat === "envoi"}`) ; côté serveur aucun dédoublonnage (`route.ts:104-136` : insert + notification à chaque POST).
- Borné par `DEFAUT_ECRITURE` = **30 req/60 s par IP** (limiteur-api-publique.ts:33-36), clé partagée entre les deux routes (`public:demandes-amelioration:ecriture`, la variante v1 wrappe `verifierDebit` — limiteur:205-211) ; testé 429 + `retry-after` (`route.test.ts:125-143`, fuite d'IP non plus dans la réponse, test:141-142). Plafond global quotidien absent : arbitrage P3.

### P3-4 — Route v1 sans test + notes de conformité mineures

- `src/app/api/public/v1/demandes-amelioration/route.ts` : aucun `route.test.ts` — mais `glob src/app/api/public/v1/**/route.test.ts` → **aucun test v1 n'existe sur tout le dossier** (lacune transverse, pas spécifique à cette zone).
- `console.error` unique dans la zone (`notification-feedback.ts:85`) : **non-écart** — volontaire, testé (`notification-feedback.test.ts:103-116`), cohérent avec le pattern repo (`erreurs.ts:199` logue aussi en brut, l'assainissement ne s'applique qu'aux messages stockés).
- GET/POST n'utilisent pas le helper `verifierDroit` mais `obtenirSession` + `estAutorise` en ligne (`route.ts:40-46,85-90`) : **équivalent fonctionnel exact** (mêmes statuts/messages que `autorisation.ts:293-298`), indispensable au POST qui accepte aussi le jeton — style seulement.

## 10. Contrôles conformes (FAITS, avec preuves)

| Contrôle                                                                       | Verdict                                      | Preuve                                                                                                                                                                                                     |
| ------------------------------------------------------------------------------ | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Destinataire/expéditeur non forcable par l'appelant                            | ✅                                           | `notification-feedback.ts:66-67,78` — env only                                                                                                                                                             |
| Dégradation silencieuse, jamais de 500 (D13)                                   | ✅                                           | garde `estNotificationFeedbackConfiguree()` :61 + `try/catch` :63-89 ; test route avec `stubEnv` vide (`route.test.ts:97-98`)                                                                              |
| MATRICE deny-by-default présente                                               | ✅                                           | `autorisation.ts:241-248` (`demandesAmelioration`, lecture/suppression réservées `editeur`) + tests `autorisation.test.ts:47-53`                                                                           |
| API publique : jeton Ed25519 + `clientId === CLIENT_ID`                        | ✅                                           | `autorisation.ts:320-330` ; scope-free = choix documenté D5 (commentaire route:25-29, MATRICE:239, test `route.test.ts:111-123` « arbitrage ouvert cf. T-048h »)                                           |
| Rate-limit écriture 30/60 s, 429 `{ error }` + `retry-after`, sans fuite d'IP  | ✅                                           | `route.test.ts:125-143`                                                                                                                                                                                    |
| Validation zod `validerCorps` → 400 `{ error }`, corps borné 64 Ko avant parse | ✅                                           | `validation.ts:444-448` (titre 1-200, description ≤ 5000, page ≤ 300) ; `route.test.ts:154-161` ; `limiteur:41-43`                                                                                         |
| Dates `AAAA-MM-JJ`                                                             | N/A                                          | aucun champ date dans le corps de cette zone                                                                                                                                                               |
| Aucun secret dans les erreurs                                                  | ✅                                           | `api-key` jamais journalisée ni renvoyée ; test anti-fuite `route.test.ts:141-142`                                                                                                                         |
| HTML/injection                                                                 | ✅                                           | mail en `textContent` brut (`:80`) ; rendu React auto-échappé, aucun `dangerouslySetInnerHTML` (`retours-utilisateurs/page.tsx:65-78`) ; **pas d'export CSV sur cette table** → anti formula-injection N/A |
| Tests colocalisés                                                              | ✅                                           | `notification-feedback.test.ts` (7 tests, dont 2 T-053 timeout), `route.test.ts` (11 tests), `autorisation.test.ts`                                                                                        |
| `console.*`                                                                    | ✅ (voir P3-4)                               | seul un `console.error` volontaire et testé                                                                                                                                                                |
| Timeout T-053 géré (code)                                                      | ✅ dans l'arbre de travail / ❌ non committé | voir P1-1                                                                                                                                                                                                  |

## 11. AUCUN COMMIT

- Aucune modification sous `src/**`, aucun `git commit`, aucun lint/build/test exécuté, aucun fichier du bus (tasks/registry/log/locks) ni lock touché.
- **Unique fichier écrit : `docs/coord-audit-notification-feedback.md`** (ajout de cette section ; la section STOP d'origine est intacte).

## 12. RISQUES

- **R1 (livraison)** : T-053b annoncé FAIT alors que son fix n'est committé nulle part → perte possible du code et CI qui ne l'a jamais vu (P1-1).
- **R2 (observabilité)** : config Brevo transactionnelle cassée = notification silencieusement morte, détectable seulement en test manuel (P2-1).
- **R3 (RGPD/cohérence)** : e-mail de l'auteur dans le notification mais masqué dans l'UI de consultation — à trancher (P3-1).
- **R4 (spam)** : borne 30 e-mails/min par IP vers la boîte équipe, pas de plafond quotidien (P3-3) — acceptable en l'état, à revoir si abus.

## 13. PROCHAINE ACTION

COORD1 : (1) faire **commiter** le fix timeout T-053b (ou rouvrir la tâche) avant de clôturer T-053 ; (2) arbitrer le P2-1 (ajout d'un `console.error` sur `!res.ok` — un line dans `notification-feedback.ts`, zone à re-verrouiller via lock dédié) ; (3) trancher P3-1/P3-3 (mention consentement, plafond) selon priorité produit. Aucune action en attente de mon côté.

## 14. QUESTIONS POUR COORD1

1. **P1-1** : le statut « T-053 = FAIT » peut-il être maintenu alors que `git status` montre le fix timeout non committé ? Souhaitez-vous que le détenteur (ou COORD1) committe, ou que le lock `t053b` soit rouvert ?
2. **P2-1** : validez-vous l'ajout d'un contrôle `!res.ok` + `console.error` sur la réponse Brevo (dégradation silencieuse conservée) ? Si oui, à faire dans une session lockée dédiée.
3. **P3-1** : faut-il masquer l'e-mail dans le corps de la notification (comme dans l'UI) et/ou ajouter une mention de transmission dans le dialogue du bouton de feedback ?
4. **Quota** : les envois transactionnels de ce type contourneront toujours `/api/brevo/reserver-envoi` (quota campagnes par palier) — est-ce un choix produit à consigner dans le rapport de synthèse, ou une lacune ?
