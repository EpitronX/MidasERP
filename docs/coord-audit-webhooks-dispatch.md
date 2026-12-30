# Rapport d'audit — webhooks/dispatch (VAGUE A)

- **Agent** : subagent audit (lecture seule), modèle `opencode-go/mimo-v2.6-flash`
- **Origine** : COORD1 → VAGUE A
- **Date du rapport** : 2026-12-30T19:55Z (UTC)
- **Périmètre demandé** : `src/app/api/webhooks/dispatch/route.ts` (+ imports directs)
- **Verdict** : **STOP — LOCK ENCORE ACTIF** (aucun audit P1 réalisé)

---

## 1. État du lock vérifié (contrôle préalable obligatoire)

| Champ           | Valeur exacte                                                                                                                         |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Fichier lock    | `docs/lock-audit-k3m9-webhooks-dispatch.md`                                                                                           |
| id              | `coord-20261230-125747-k3m9` (lock `*-k3m9*` / dispatch, conforme à la consigne)                                                      |
| statut          | **`locké`** (ligne 6 du fichier lock, non modifié par ce rapport)                                                                     |
| owner           | non spécifié explicitement dans le fichier lock ; l'id `coord-20261230-125747-k3m9` désigne la session COORD/audit ayant pris le lock |
| pris (âge)      | `2026-12-30T15:09:50Z` → **âge au contrôle = 4 h 45 min 39 s** (réf. horloge `2026-12-30T19:55:29Z`)                                  |
| périmètre locké | `src/app/api/webhooks/dispatch/` — « audit P1 lecture seule de repli »                                                                |

**Décision** : consigne `statut=locké` → **STOP immédiat**. Aucune lecture approfondie des imports
(`src/lib/webhooks.ts`, `src/proxy.ts`, `src/scripts/dispatcher-webhooks.ts`), aucun constat P1/P2/P3,
aucune modification, aucun commit, aucun lint/build/test.

> ⚠️ Les quelques lignes visibles ci-dessous (§4) proviennent uniquement de la lecture du fichier de
> route exigée pour identifier le périmètre/le lock ; elles **ne constituent pas un audit** et ne doivent
> pas être exploitées comme constats validés.

## 2. GATE mémoire (R2)

- `wmic OS get FreePhysicalMemory /Value` → `FreePhysicalMemory=9454820` KB.
- 9 454 820 KB ≥ 1 300 000 KB → **mémoire OK**, la suite du protocole (contrôle lock) était permise.

## 3. FAITS

1. GATE mémoire passé (9,45 GB libres).
2. Glob `src/app/api/webhooks/dispatch/**/route.ts` → **1 fichier** : `src/app/api/webhooks/dispatch/route.ts`.
3. Glob verrous → `docs/lock-t048a-auth-verifier-k3m9.md` et `docs/lock-audit-k3m9-webhooks-dispatch.md`.
4. Lock correspondant lu : **statut = `locké`**, pris à `2026-12-30T15:09:50Z`, périmètre exactement
   celui du présent audit (`src/app/api/webhooks/dispatch/`).
5. Conformément à la consigne COORD1 : **STOP immédiat**, rapport rédigé, périmètre non audité.

## 4. Éléments hors audit (NON CONSTATS — identification du périmètre uniquement)

`src/app/api/webhooks/dispatch/route.ts` (21 lignes) : POST sans session (« CHEMINS_PUBLICS » dans
`src/proxy.ts`), authentification par en-tête `x-webhooks-dispatch-secret` contre
`WEBHOOKS_DISPATCH_SECRET` (l.9-17), corps non parsé, puis appel de `traiterLivraisonsWebhook()`
(`@/lib/webhooks`, l.19). → À examiner **dans un audit futur, après libération du lock** : comparaison
constante du secret, anti-rejeu/idempotence, contrôle zod du corps, escalade de privilèges, dégradation
silencieuse (l.10-11 semble renvoyer 503 sans nommer la variable — à confirmer), fuite de stack.

## 5. PREUVES

- Sortie WMI : `FreePhysicalMemory=9454820`.
- Glob : `src/app/api/webhooks/dispatch/route.ts` (1 match) ; locks : `docs/lock-audit-k3m9-webhooks-dispatch.md`.
- Contenu lock (extrait exact, non modifié) :
  `- id : coord-20261230-125747-k3m9` / `- pris : 2026-12-30T15:09:50Z` / `- statut : locké`.
- Horloge de contrôle : `2026-12-30T19:55:29Z`.

## 6. AUCUN COMMIT

Aucun commit, aucune modification `src/**`, aucun lint/build/test, aucun accès au bus
(tasks/registry/log/locks) — seul le fichier de lock (lecture) et le présent rapport (écriture) ont été touchés.
Le présent fichier est le **seul fichier écrit**.

## 7. RISQUES

- La route dispatch est une **frontière de confiance** (secret partagé, sans session) et reste **non audité
  en P1** tant que le lock `k3m9` est actif : risque d'oubli de revue (double livraison, rejeu, contenu
  non validé) si le lock n'est jamais libéré.
- Lock potentiellement **abandonné** (âge > 4 h 45 sans notification de libération) : si le détenteur est
  parti, le périmètre reste verrouillé indéfiniment.

## 8. PROCHAINE ACTION

1. **COORD1** : interroger le détenteur du lock `coord-20261230-125747-k3m9` (ou constater son abandon).
2. Si **libéré/annulé** → relancer ce sous-audit sur le périmètre `src/app/api/webhooks/dispatch/` +
   imports directs (`src/lib/webhooks.ts`, `src/proxy.ts`, `src/scripts/dispatcher-webhooks.ts`), avec les
   contrôles P1 : comparaison constante du secret, anti-rejeu/idempotence, zod strict du corps, escalade de
   privilèges, dégradation silencieuse, erreurs JSON `{ error }` sans stack.
3. Si **toujours locké et actif** → maintenir le STOP, réserver le slot à la vague suivante.

## 9. QUESTIONS POUR COORD1

1. Le lock `coord-20261230-125747-k3m9` est-il encore tenu par un agent vivant, ou considérer son abandon
   (âge 4 h 45) et le libérer d'office ?
2. Faut-il enchaîner immédiatement sur un périmètre non locké en attendant, ou clore la VAGUE A pour ce
   segment ?
