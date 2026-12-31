# Audit P1 LECTURE SEULE — `src/app/adherents/nouveau/page.tsx` (18 l.) — 2026-12-30

## Périmètre

- **Fichier audité (seul objet)** : `src/app/adherents/nouveau/page.tsx` (18 lignes).
- **Contexte de lecture (non modifiable)** : `src/app/adherents/adherent-form.tsx` (96 l.), `src/app/adherents/page.tsx` (audit ff3b déjà livré), `src/lib/autorisation.ts` (MATRICE `contacts` l.44-47 ; `adherents` l.75-79), `src/proxy.ts` (l.85-99), `src/app/pilotage/page.tsx` (garde l.65-76), `src/app/erreurs/page.tsx:14-22` (patron de garde), `src/db/schema-metier.ts` (l.332-335), `src/components/barre-navigation.tsx:125,139`.
- **Zones hors périmètre (non lues, non traitées)** : `contacts|documents|prospection|support|sav|webhooks|vitrine|store|finance lot25`, `src/app/layout.tsx`, `src/lib/auth.ts`, `src/app/api/**`.
- **Nature** : audit **P1 LECTURE SEULE** — aucun correctif, aucun npm, aucun commit ; seul fichier écrit = ce rapport.

### Prérequis / re-scan (étapes 1-2)

- **Mémoire (R2)** : `wmic OS get FreePhysicalMemory /Value` → **`FreePhysicalMemory=8571756`** (≈ 8,2 Go libres) — lancement autorisé.
- **Locks** : grep `adherents/nouveau` dans `docs/lock-*.md` → **0 occurrence** (le grep large `docs/` ne remonte de matchs que dans des rapports, jamais dans un `lock-*.md`) → **pas de STOP**. (Le lock `lock-champversion-adherent-form.md` porte sur `adherent-form.tsx` en édition, pas sur `nouveau/page.tsx`, et ne contient pas `adherents/nouveau`.)
- **`git status --porcelain -- src/app/adherents`** → **sortie vide (arbre propre)** : aucun WIP concurrent sur le périmètre.
- **`docs/coord-tasks.md`** : aucune tâche `EN_COURS` ne cible `src/app/adherents/nouveau` (les `EN_COURS` — T-023, T-024, T-025, T-053, T-054, T-055, T-056, T-062 — portent sur d'autres fichiers) → aucun conflit de tâche.

---

## Constats

### P1

| # | Fichier:ligne | Constat + justification | Recommandation |
|---|---|---|---|
| **P1-1 (confirmé, non recompté)** | `src/app/adherents/nouveau/page.tsx:1-3, :8-10, :15` | **Table `contacts` ENTIERE (annuaire, PII `nom`) passée en props au formulaire, sans aucun contrôle de rôle.** Preuves : (a) l.1-3 = imports `db` / `contacts` / `AdherentForm` **uniquement** — aucun `cookies`, `verifierJetonSession`, `redirect`, `estAutorise` dans le handler (lecture intégrale des 18 l.) ; (b) l.8-10 = `db.select({ id, nom }).from(contacts)` sans `where` ni jointure de filtrage → **lignes 0..N de l'annuaire complet** ; (c) l.15 = sérialisation intégrale en props au Client Component ; (d) `proxy.ts:85-91` exige une **session** pour toute page non publique mais **ne lit jamais le rôle** (le filet RBAC `proxy.ts:96-99` ne s'applique qu'aux chemins `/api/`) → **URL directe possible pour tout rôle authentifié** ; (e) MATRICE `contacts` = `administrateur`/`gestionnaire` **seulement** (`autorisation.ts:44-47`) → rôles `pilotage`, `mc`, `artiste`, `editeur` lisent l'annuaire complet par la page **alors que l'API refuse** (`verifierDroit` + RBAC proxy) = **bypass d'autorisation réel** ; (f) critère E06 (`master-directives.md:175`) rempli : page exposant des données métier (PII noms de contacts) **sans vérification de droit ET sans garde de rôle** → **P1**. La page `adherents/nouveau` est même *a priori* plus sensible que la liste : elle est le point d'entrée d'écriture (`adherents` = `ecriture` pour admin/gestionnaire seulement, `autorisation.ts:75-79`), donc le bon garde est `ecriture` (voir Recommandations). | Patron `erreurs/page.tsx:14-22` : lire la session (`cookies()` + `verifierJetonSession`) **avant** tout `db`, `if (!session \|\| !estAutorise(session.role, "adherents", "lecture")) redirect("/")` — et, page de création, **`estAutorise(session.role, "adherents", "ecriture")`** est la variante strictement conforme (exclut `pilotage` qui n'a que `lecture`), les deux excluant de toute façon `mc`/`artiste`/`editeur`/`pilotage` de la lecture de `contacts`. |

### P2

| # | Fichier:ligne | Constat + justification | Recommandation |
|---|---|---|---|
| **P2-1 (confirmé, non recompté — 3ouu `coord-20261230-004111-3ouu-report.md:1781,1819`)** | `src/app/adherents/adherent-form.tsx:27-51, :57-67, :87` + `page.tsx:8-10` | **Sélecteur sans exclusion des déjà-adhérents + double-clic/double soumission.** (a) `page.tsx:8-10` charge **tous** les contacts, aucun anti-join sur `adherents.contact_id` → un contact déjà adhérent re-sélectionnable ; (b) `soumettre` (l.27-51) n'a **aucun état `enCours`** et le `<button type="submit">` (l.87) n'est **pas désactivé pendant l'envoi** → double-clic = deux `POST /api/adherents` = **deux lignes** (pas d'unicité côté base : cf. 3ouu, 0 `UNIQUE` sur `adherents.contact_id`) → membres comptés deux fois, cotisation orpheline → relance d'impayé à tort. **Confirmé ici sans recomptage** (antériorité 3ouu P2-1, déjà noté sur CE périmètre ; audit API `coord-audit-adherents-20261230.md` P2-5 le cite aussi). | Sous GO : anti-join des déjà-adhérents dans `page.tsx:8-10` (`leftJoin` + `where is null` ou `notIn`) **et** état `enCours` + `disabled` sur le bouton (déjà recommandé par 3ouu) ; à traiter avec la migration `UNIQUE` additive `adherents(contact_id)` côté DB. |

**Aucun nouveau P2** sur ce fichier.

### P3

| # | Fichier:ligne | Constat + justification | Recommandation |
|---|---|---|---|
| **P3-1 (nouveau)** | `src/app/adherents/adherent-form.tsx:60-67` (rendu depuis `page.tsx:8-10`) | **Aucun état vide** : si `contactsDisponibles` est `[]` (base neuve / seed non lancé), le `<select>` n'affiche que l'option « Aucun » (l.61) — aucun message, aucun lien « Créer un contact » — et le formulaire reste soumissible, produisant un adhérent sans contact (`contactId: null`, l.38). L'utilisateur ne distingue pas « pas de contacts » d'un défaut d'affichage. | Message explicite « Aucun contact disponible — créez d'abord un contact » + désactivation du submit tant que la liste est vide (ou lien vers `/contacts/nouveau`). |
| **P3-2 (nouveau)** | `src/app/adherents/adherent-form.tsx:47-48` | **Le 403 de l'API est avalé par une erreur générique** : tout `!response.ok` → « Impossible d'enregistrer l'adhérent. » Un rôle sans droit `ecriture` (ex. `pilotage` qui a réussi à atteindre la page via l'URL directe) remplit le formulaire, soumet, et reçoit un message d'échec muet au lieu de « droits insuffisants » — alors que `route.ts` renvoie un 403 propre (cf. ff3b P3-4, `coord-coord-20261230-160427-ff3b-report.md:603`, qui notait déjà le « bouton mort » au niveau du **lien** de `adherents/page.tsx:22` ; ici le constat porte sur le **traitement d'erreur du formulaire**, périmètre distinct). | Distinguer `response.status` : 401 → reconnexion, 403 → « Droits insuffisants (rôle X) », 409 → « Conflit / déjà enregistré », 400 → message serveur. Se combine avec P1-1 : la garde de rôle rend ce cas théorique, mais le message reste à corriger pour la robustesse. |

### Info

| # | Fichier:ligne | Constat | Recommandation |
|---|---|---|---|
| **Info-1** | `src/proxy.ts:85-91` vs `:96-99` | Contexte systémique connu (règle du projet, jamais contestée ici) : le proxy garantit la **présence** d'une session sur les pages mais ne vérifie **jamais le rôle** hors `/api/` — toute page doit donc se garer elle-même. Aucune réclamation d'« accès anonyme » (DF3 rétractée) : la page **exige une session**, c'est le **rôle** qui manque. | Rien à faire côté proxy ; garde dans la page (P1-1). |
| **Info-2** | `src/app/adherents/nouveau/page.tsx:8-10` + `adherent-form.tsx:60-61` + `schema-metier.ts:334` | `adherents.contactId` est **nullable** (`uuid` sans `.notNull()`) et l'option « Aucun » (l.61) + `contactId \|\| null` (l.38) rendent l'adhérent **sans contact** volontairement possible au niveau schéma — cohérent avec le type, mais en tension avec `seed-demo.ts:155-168` qui lie toujours un contact (« fiche d'adhésion du contact »). | Clarifier l'intention métier (si un contact doit être obligatoire : `.notNull()` en migration additive + option « Aucun » retirée ; sinon, documenter). |
| **Info-3** | `src/app/adherents/nouveau/page.tsx:5` | `export const dynamic = "force-dynamic"` : cohérent avec les pages du module et requis une fois la garde `cookies()` ajoutée (le rendu doit être par requête). Aucun défaut. | Conserver ; la garde P1-1 s'y inscrit naturellement. |
| **Info-4 (déjà noté — 4b17 P2-4)** | `adherent-form.tsx:27-29` ≡ `page.tsx:8-10` | Duplication du chargement de la liste de contacts (code repris mot pour mot), aucun helper partagé. **Confirmé, non recompté** (antériorité `coord-coord-20261230-160429-4b17-report.md:663`). | Extraire un helper de chargement unique une fois la garde en place. |
| **Info-5 (déjà noté — audit API adherents)** | `page.tsx:8-10` (liste figée au rendu) | La liste de contacts est figée au rendu : contact supprimé entre rendu et envoi → FK `23503` → 500 côté `POST` (constat **posé sur l'API**, `coord-audit-adherents-20261230.md` P2-5, qui cite explicitement ce fichier comme origine de la liste figée). **Confirmé, non recompté** ici (traitement porté par la tâche API). | Rattrapage `estViolationContrainteFk` → 409 dans `creerAvecAudit` (chantier transverse, hors périmètre de cet audit). |

---

## Points forts

- **Extrêmement lisible et minimal** : 18 lignes, une seule requête, un seul composant — pas de logique dispersée, pas de duplication de formulaire (le Client Component `adherent-form.tsx` est partagé création/édition).
- **Requête ciblée** : `select({ id, nom })` ne projette que 2 colonnes (pas de `select()` toutes colonnes comme d'autres pages sœurs) — le volume de PII exposée est déjà au minimum utile au sélecteur.
- **Séparation Server/Client propre** : la requête `db` reste côté serveur (RSC), aucune clé/API exposée au navigateur, `force-dynamic` explicite et commenté par le modèle du module.
- **Le POST est lui-même défendu** : la page ne fait que du rendu ; l'écriture passe par `/api/adherents` (verifierDroit + RBAC proxy + `champVersion` géré côté form l.41-43) — la faille est **strictement** de lecture/affichage, donc le correctif tient en ~6 lignes de garde.
- **Patrons de garde déjà disponibles dans le projet** : `erreurs/page.tsx:14-22` (défense en profondeur commentée), `pilotage/page.tsx:65-76` (liste blanche de rôles), `estAutorise` de `barre-navigation.tsx:139` — aucune invention nécessaire.

---

## Recommandations (aucun correctif appliqué — GO COORD1 requis)

1. **Garde de rôle AVANT toute lecture `db` (P1-1)** — patron `erreurs/page.tsx:14-22`, ordre identique (session d'abord, données ensuite) :

   ```tsx
   import { cookies } from "next/headers";
   import { redirect } from "next/navigation";
   import { verifierJetonSession } from "@/lib/auth";
   import { estAutorise } from "@/lib/autorisation";

   export default async function NouvelAdherentPage() {
     const magasinCookies = await cookies();
     const session = verifierJetonSession(magasinCookies.get("session")?.value ?? "");
     if (!session || !estAutorise(session.role, "adherents", "lecture")) {
       redirect("/");
     }
     const contactsDisponibles = await db.select({ id: contacts.id, nom: contacts.nom }).from(contacts);
     // ...
   }
   ```

   - Variante **recommandée** : `estAutorise(session.role, "adherents", "ecriture")` — la page est une **création** ; `ecriture` n'est accordé qu'à `administrateur`/`gestionnaire` (`autorisation.ts:75-79`), **ce qui exclut aussi `pilotage`**, seul rôle « légitime » (lecture seule) qui passerait un garde en `lecture` tout en continuant à lire l'annuaire `contacts` (`autorisation.ts:44-47`, admin/gestionnaire seulement). Le garde en `lecture` du patron reste conforme au plan de tâche et élimine déjà `mc`/`artiste`/`editeur` ; `ecriture` est le choix strictement sûr.
   - **Ne jamais** charger `contacts` avant la garde (le constat P1 tient justement à la requête exécutée avant tout contrôle).
2. **P2-1 (sous GO, déjà arbitrée par 3ouu)** : anti-join des déjà-adhérents dans le select + état `enCours`/`disabled` sur le bouton, en complément de la migration `UNIQUE` additive côté DB.
3. **P3-1** : état vide du sélecteur (message + désactivation) et **P3-2** : messages d'erreur distinguant 401/403/409 dans `adherent-form.tsx:47-48`.
4. **Suite module** : la même garde s'applique aux sœurs déjà signalées (`adherents/page.tsx`, `adherents/[id]/page.tsx` — 4b17 I-32/I-39), idéalement via un helper partagé pour éviter la duplication Info-4.

---

## Dédup (honnetete — aucun constat recompté s'il existe déjà)

| Constat ici | Antériorité | Compté ? |
|---|---|---|
| P1-1 (garde absente + `contacts` entier en props) | **4b17** `coord-coord-20261230-160429-4b17-report.md:675 (I-32)` et `:726 (I-39)` — citent explicitement `adherents/nouveau/page.tsx` (« aucune garde, même liste complète `:8-10` ») ; **même famille** que `echanges/nouveau` (audit ff3b) et `consentements/nouveau` **promue P1** par `docs/coord-arbitrage-e06-pages.md:26,48,78` ; classée **Info** par 4b17, **confirmée P1 ici** au critère E06. | **Confirmé, NON recompté comme nouveau** (comptage famille déjà porté par ff3b/e06). |
| P2-1 (sélecteur sans exclusion + double-clic) | **3ouu** `coord-20261230-004111-3ouu-report.md:1781,1819` (P2-1) + audit API `coord-audit-adherents-20261230.md` P2-5/P2-1. | **Confirmé, NON recompté.** |
| Info-4 (duplication code liste contacts) | **4b17** `:663` (P2-4). | **Confirmé, NON recompté.** |
| Info-5 (liste figée → 500 FK) | **`coord-audit-adherents-20261230.md` P2-5** (cite ce fichier). | **Confirmé, NON recompté.** |
| P3-1 (état vide), P3-2 (403 avalé) | **Aucune antériorité trouvée** sur CE fichier (grep `adherents/nouveau` dans `docs/` : seuls 4b17, 3ouu, ff3b P3-4 — qui porte sur le **lien** de `adherents/page.tsx:22`, pas sur le formulaire). | **Nouveaux.** |
| Contexte proxy session-sans-rôle | Règle connue (`proxy.ts:93-99` commentée, arbitrage e06 §19). | Info de contexte, non compté en anomalie. |

**Aucun P1/P2 antérieur ouvert spécifiquement sur `adherents/nouveau/page.tsx`** (grep locks = 0, arbre propre, aucune tâche `EN_COURS`) → le P1-1 est **confirmé** (pas infirmé) et les nouveautés sont exclusivement en P3.

---

## Bilan — **1 P1 / 0 P2 / 2 P3 / 5 Info**

- **1 P1** — P1-1 (confirmé, antériorité 4b17 I-32/I-39 + famille e06 : **non recompté en nouveau**).
- **0 P2** — P2-1 confirmé (3ouu) mais **non recompté**.
- **2 P3** — P3-1 état vide, P3-2 403 avalé par erreur générique (**nouveaux**).
- **5 Info** — Info-1 proxy, Info-2 `contactId` nullable, Info-3 `force-dynamic`, Info-4 duplication (4b17, non recompté), Info-5 liste figée (audit API, non recompté).
