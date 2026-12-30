# Rapport d'audit — `src/lib/audit.ts` (lib d'audit/traçabilité)

- **Mission** : COORD1 → VAGUE A, audit lecture seule (GO accordé)
- **Périmètre** : `src/lib/audit.ts`, points d'appel directs (`src/lib/ecriture-auditee.ts`, `src/lib/api.ts`, `rembourser/route.ts`), schéma `src/db/schema-audit.ts`, migration `drizzle/0031_*.sql`
- **Branche** : `phase-2-conception-design`
- **Aucune modification** : ce document est le seul fichier écrit ; aucun commit, aucun lint/test/build exécutés.

## Contrôles préalables (R2 + locks)

- **Mémoire** : `FreePhysicalMemory=9428888 KB` (9,0 Go) ≥ 1 300 000 KB → GO.
- **Locks** : aucun `docs/lock-*.md` ne couvre `src/lib/audit.ts` (grep `lib/audit` dans `docs/lock-*.md` → 0 match). `lock-t024-limiteur-multi-instance.md:6` mentionne `src/db/schema-audit.ts` mais uniquement pour `rate_limit_counters` sous GO COORD1 — hors périmètre de cette lib. Aucun lock `statut=locké` sur ce périmètre → poursuite.
- **Anomalie d'outil à signaler (voir §ANNEXE)** : le grep initial a produit 2 résultats fantômes sur `rembourser/route.ts` (infirmés par lecture + `git show` + grep littéral).

## FAITS (vérifiés)

1. **Écriture** : `consignerAudit(executeur, request, params)` (`src/lib/audit.ts:24-49`) est la seule porte d'entrée. Elle lit la session cookie HMAC (`audit.ts:35` → `autorisation.ts:281-284`), fallback jeton Bearer API publique Ed25519 vérifié localement (`audit.ts:36` → `jeton-api-publique.ts:127-145`, échec → `null` silencieux), puis insère une ligne `audit_log` (`audit.ts:38-48`).
2. **Appels directs** : uniquement `ecriture-auditee.ts` (`:43`, `:107`, `:158` — dans la transaction métier) et… c'est tout. ~35 routes passent par les helpers `creerAvecAudit/modifierAvecAudit/supprimerAvecAudit` ; `supprimerParId` (`src/lib/api.ts:26`) route aussi les suppressions par helper.
3. **Immuabilité DB** : migration `drizzle/0031_ajoute_audit_log_et_versions.sql:41-49` → trigger `BEFORE UPDATE OR DELETE` qui lève une exception. Append-only pour UPDATE/DELETE. **TRUNCATE non couvert** (trigger ligne à ligne).
4. **Aucun lecteur** : ni route API, ni page UI, ni script ne lit `audit_log` (grep `auditLog|audit_log` sur `src/` → seulement schema + lib + commentaire `purger-donnees-temporaires.ts:173`). `MATRICE` ne contient aucune table « audit » (`autorisation.ts`, grep `audit` → 0).
5. **Aucune purge** : `purger-donnees-temporaires.ts:173-175` exclut explicitement `audit_log` (« obligation légale de traçabilité »).
6. **Test** : **aucun test** pour `src/lib/audit.ts` (glob `src/lib/audit*.test.ts` → vide). `ecriture-auditee.test.ts` (15 lignes) ne teste que `reponseConflitVersion`, pas le chemin d'audit.
7. **Robustesse** : `consignerAudit` est `await` **dans la transaction** (`ecriture-auditee.ts:40-51, 79-116, 144-166`) → un échec d'audit **annule l'écriture métier et fait échouer la requête (500)**. Pas de try/catch, pas d'asynchrone différé, pas de batch. Choix délibéré d'atomicité (doc `audit.ts:16-23`).
8. **PII** : `avant`/`apres` stockent **la ligne métier complète en jsonb** (`audit.ts:44-45`, `ecriture-auditee.ts:47,111-112,162`) sans aucun masquage ; `adresseIp` stockée en clair (`audit.ts:47,10-14`).
9. **Anonymisation RGPD** : `POST /api/contacts/[id]/anonymiser` (`route.ts:33-47`) anonymise la table `contacts` mais **ne touche pas `audit_log`** (impossible : trigger) et **n'est elle-même pas journalisée**.
10. **Suppression utilisateur** : `DELETE /api/utilisateurs/[id]` (`route.ts:151-154`) sans interception FK, alors que `audit_log.utilisateur_id` a `ON DELETE no action` (`0031:32`).

## Constats

### P1 — Traçabilité absente sur les actions les plus sensibles

Les routes ci-dessous écrivent en SQL direct, **sans passer par `consignerAudit`** (grep `consignerAudit` sur `src/` : 0 appel hors `ecriture-auditee.ts`) :

| Route (fichier:ligne)                                                                                                                            | Sensibilité                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------- |
| `src/app/api/utilisateurs/route.ts:51`                                                                                                           | Création de compte + rôle                         |
| `src/app/api/utilisateurs/[id]/route.ts:76`                                                                                                      | Changement de rôle / e-mail / mot de passe (hash) |
| `src/app/api/utilisateurs/[id]/route.ts:152`                                                                                                     | Suppression de compte                             |
| `src/app/api/cles-api/route.ts:109`                                                                                                              | Création de clé API                               |
| `src/app/api/cles-api/[id]/route.ts:43`, `cles-api/jeton/route.ts:36`                                                                            | Révocation / rotation de jeton                    |
| `src/app/api/store/commandes/[id]/rembourser/route.ts:58-66`                                                                                     | Remboursement (statut `payee`→`remboursee`)       |
| `src/app/api/store/commandes/[id]/paiement/route.ts:63`                                                                                          | Passage en payée                                  |
| `src/app/api/store/panier/commander/route.ts:93,100,142,149`                                                                                     | Commande + paiement                               |
| `src/app/api/stripe/webhook/route.ts:39,60,106,120,178,192`                                                                                      | Événements financiers Stripe                      |
| `src/app/api/contacts/[id]/anonymiser/route.ts:33-37`                                                                                            | Effacement RGPD art. 17                           |
| `src/app/api/billets/[id]/entree/route.ts:26`                                                                                                    | Validation d'entrée (accès physique)              |
| `src/app/api/public/v1/evenements/route.ts:111`, `public/v1/billets/route.ts:110`, `public/billets/route.ts:46`, `public/evenements/route.ts:50` | Écritures API publique (Bearer)                   |

Le grep des écritures SQL directes recense **117 `.insert/.update/.delete`** dans les routes (`src/app/api`), dont environ la moitié hors audit. Incohérence majeure : la lib documente `utilisateurRole: "api_publique"` (`audit.ts:40`) pour les appels API publique, mais **aucune route publique ne l'appelle** — la branche est morte.

### P1 — PII en clair dans un journal immuable et sans rétention

- `audit.ts:44-45` : `avant`/`apres` = ligne complète, **aucun masquage** — alors que le précédent maison existe : `erreurs.ts:187` (`assainirMessageErreur`) assainit même un simple message. Exemples de PII immuables : `contacts.email/telephone` (`schema-metier.ts:100-101`), `adherents.email/telephone` (`:76-77`), `consentements`, montants `paiements`.
- `audit.ts:47` : `adresseIp` en clair (donnée personnelle RGPD).
- **Effacement RGPD non répercuté** : après anonymisation d'un contact, l'e-mail/téléphone d'origine reste dans les lignes `avant/apres` du journal (`ecriture-auditee.ts:47,111-112`), jamais purgé (`purger-donnees-temporaires.ts:173-175`) — ni documenté comme base légale de rétention.
- Aucune durée de conservation chiffrée nulle part (art. 5(1)(e) RGPD) : « obligation légale » invoquée en commentaire seulement.

### P2

- **P2.1 — IP falsifiable** : `audit.ts:10-14` prend la **première** valeur de `X-Forwarded-For`, que le client peut préfixer lui-même derrière Traefik → un attaquant peut écrire une IP arbitraire dans sa propre trace d'audit (intégrité) + PII en clair (voir P1). La valeur de confiance est le dernier saut proxy.
- **P2.2 — Suppression utilisateur → 500** : FK `audit_log.utilisateur_id` `ON DELETE no action` (`0031:32`) + `utilisateurs/[id]/route.ts:151-154` sans interception FK (le helper `estViolationContrainteFk` existe et n'est pas utilisé ici) → tout utilisateur ayant déjà une action audité est **insupprimable** → violation FK non catchée → 500 (les autres garde-fous de la route sont pourtant en 409 soignés).
- **P2.3 — Échec d'audit = 500 métier, sans monitoring** : choix fail-closed correct pour une trace (atomicité, `audit.ts:16-23`), mais si la table est absente (migration partielle), **toutes** les écritures auditées tombent en 500 sans alerte dédiée — à documenter (README/AGENTS) comme arbitrage délibéré, et à surveiller. Inversement : un échec silencieux de traçabilité serait pire — ne « dégrader » jamais en ignore-catch ici.
- **P2.4 — Zéro test du chemin d'audit** : `src/lib/audit.ts` non testé ; `ecriture-auditee.test.ts:4-15` ne couvre que `reponseConflitVersion`. Personne ne vérifie qui est attribué (session vs `api_publique` vs `null`), ni que `chemin` exclut bien la query string.

### P3

- **P3.1 — `cle_api_id` jamais renseigné** : colonne présente (`schema-audit.ts:17`, `0031:7`) mais `consignerAudit` ne l'affecte pas (`audit.ts:38-48`) → l'attribution API publique s'arrête à un rôle texte.
- **P3.2 — `horodatage` sans fuseau** : `timestamp` sans `withTimezone` (`0031:4`, `schema-audit.ts:14`) → UTC seulement si le serveur Postgres tourne en UTC (défaut Docker, non garanti hors prod).
- **P3.3 — TRUNCATE hors trigger** : `0031:47-49` ne couvre que UPDATE/DELETE ligne par ligne → `TRUNCATE audit_log` reste possible pour un rôle avec le privilège (admin DB).
- **P3.4 — Journal inexploitable sans SQL** : aucun lecteur UI/API → pas de purge possible via l'UI (bon point) mais aucune supervision ni exploitation de la traçabilité par les utilisateurs légitimes.
- **P3.5 — Écritures partielles auditées** : ex. `store/commandes/route.ts:88-100` journalise la commande mais pas `lignesCommandeModules` (insert brut `:100`) ; `store/modules/[slug]/commandes/route.ts:179` idem (`:189`).

## PREUVES (citations)

```ts
// src/lib/audit.ts:10-14, 38-48
function adresseIp(request: NextRequest): string | null {
  const xForwardedFor = request.headers.get("x-forwarded-for");
  if (xForwardedFor) return xForwardedFor.split(",")[0]?.trim() ?? null; // 1re valeur = client-controllable
  return request.headers.get("x-real-ip");
}
...
await executeur.insert(auditLog).values({
  utilisateurId: session?.userId ?? null,
  utilisateurRole: session?.role ?? (jetonApi ? "api_publique" : null),
  ...
  avant: params.avant ?? null,   // ligne complète en clair, aucun masquage
  apres: params.apres ?? null,
  chemin: request.nextUrl.pathname, // positif : query string exclue (pas de jeton dans l'URL)
  adresseIp: adresseIp(request),    // PII en clair
});
```

```sql
-- drizzle/0031_ajoute_audit_log_et_versions.sql:32, 41-49
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_utilisateur_id_utilisateurs_id_fk"
  FOREIGN KEY ("utilisateur_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ...;
CREATE TRIGGER audit_log_immuable BEFORE UPDATE OR DELETE ON "audit_log"
  FOR EACH ROW EXECUTE FUNCTION interdire_modification_audit_log();  -- TRUNCATE non couvert
```

```ts
// src/lib/erreurs.ts:187 (référence maison : le précédent de masquage existe)
message: assainirMessageErreur(parametres.message),
// src/scripts/purger-donnees-temporaires.ts:173-175
// N'inclut jamais audit_log (fil "fondations critiques") : ce journal est
// immuable par contrainte base de données (obligation légale de
// traçabilité), jamais purgé par ce script.
```

```ts
// src/app/api/utilisateurs/[id]/route.ts:151-154 — delete brut, sans audit, sans interception FK
const [supprime] = await db.delete(utilisateurs).where(eq(utilisateurs.id, id)).returning();
// src/app/api/store/commandes/[id]/rembourser/route.ts:58-61 — remboursement non journalisé
const [miseAJour] = await db.update(commandesModules).set({ statut: "remboursee" })...
```

## RISQUES

1. **Perte de traçabilité RGPD** : création/suppression de comptes, changements de rôle, remboursements, effacements RGPD et écritures API publique n'ont **aucune trace** — en cas de litige ou d'incident, l'histoire est incomplète exactement là où elle compte.
2. **Fuite PII** : e-mails/téléphones/IP en clair, éternels (append-only, pas de rétention), non effacés par l'anonymisation → exposition aggravée en cas de fuite de la table ou d'export.
3. **Intégrité partielle** : IP falsifiable, TRUNCATE possible, `cle_api_id` mort — le journal est robuste aux altérations naïves mais pas aux manipulations de confiance proxy ni aux privilèges DB élevés.
4. **Disponibilité** : FK utilisateur bloquante (500 à la suppression) + fail-closed de l'audit sans monitoring (P2.3).
5. **Confiance excessive** : l'UI montre « tout est audité » alors que ~la moitié des écritures ne le sont pas (couverture inégale = faux sentiment de conformité).

## PROCHAINE ACTION

1. Soumettre ce rapport à COORD1 pour arbitrage des P1 (aucune écriture avant GO).
2. Si GO : lot 1 = brancher `consignerAudit` sur les routes sensibles listées en P1 (priorité `utilisateurs`, `cles-api`, `rembourser`, `anonymiser`, API publique — la branche `api_publique` existe déjà) ; lot 2 = masquage PII à l'écriture (`avant`/`apres` sélectifs ou helper type `assainirMessageErreur`) + politique de rétention documentée ; lot 3 = P2 (XFF dernier saut, FK utilisateur, tests).
3. Recommandation : ne **jamais** envelopper `consignerAudit` en `catch {}` silencieux — l'atomicité fail-closed est le bon choix ; ajouter plutôt une alerte sur échec.

## QUESTIONS POUR COORD1

1. **P1 couverture** : les routes `utilisateurs` / `cles-api` / `rembourser` / `anonymiser` / API publique sont-elles intégrées à la vague en cours, ou faut-il une task dédiée après GO ?
2. **P1 PII** : arbitrage RGPD — masquer `email/telephone/adresse` dans `avant`/`apres` au prix d'une trace moins exploitable, ou tout journaliser + durée de conservation légale documentée ? Qui valide la base légale ?
3. **P2.2 FK** : préfères-tu `ON DELETE SET NULL` (migration additive) ou interception FK en 409 dans la route `utilisateurs/[id]` ?
4. **Anomalie d'outil** : mon grep initial a renvoyé 2 faux positifs sur `rembourser/route.ts` (lignes « consignerAudit » inexistantes, infirmées par `git show HEAD:...` et lecture). Sais-tu ce phénomène ? À recouper systématiquement avant de trancher un écart.

## ANNEXE — anomalie d'outil (traçabilité)

- 1er grep (`consignerAudit` sur `src/`) : 2 entrées affichées pour `store/commandes/[id]/rembourser/route.ts` (L5 import, L95 appel) — **infirmées** : le fichier fait 69 lignes, ne contient ni import ni appel (grep littéral = 0 match), `git show HEAD:...` = 0 match, historique `ee40469` = création sans audit. Idem pour un 2e grep (`audit_log`, L24). État vérifié retenu : **la route remboursement n'appelle pas l'audit** (constat P1).
- Mémoire : 9 428 888 KB libres avant démarrage. Aucun lock sur le périmètre. **Aucun commit** (interdits respectés : `src/**` non modifié, aucun lint/test/build lancé).
