# Audit P1 — Pages Server Components sans garde de rôle (2026-12-30)

- **Agent** : subagent reconnaissance (lecture seule) — aucune modification code, aucun commit.
- **Branche** : `phase-2-conception-design`.
- **Lock Étape 0** : `docs/lock-audit-c411-pages-gardes.md` → statut **libéré** (ligne 6, libéré le 2026-12-30T19:05:00+01:00). Re-scan des 37 fichiers `docs/lock-*.md` : aucun lock actif couvrant `src/app/**/page.tsx`, `releves-bancaires`, `paiements`, `lieux`, `echeances`, `financements` ou `consentements` (seule autre mention : `docs/lock-audit-3ouu-parametres-financiers-route.md:18` qui *cite* le lock libéré). **Fichier `docs/coord-audit-pages-rsc-20261230.md` absent avant cette session** (glob 0 résultat) → pas de STOP, rapport ci-dessous.
- **Périmètre audité** : 16 `page.tsx` (1 prioritaire + 15 en passe rapide).
- **Chiffres globaux** : **16 pages auditées — 9 P1 / 7 P2 / 2 P3 / 4 INFO — 0 garde serveur trouvée sur les 16**.

## Constat transverse (systémique)

1. **Aucune des 16 pages n'appelle `verifierJetonSession`** (grep `verifierJetonSession` dans `src/app/**/page.tsx` : 10 hits — `mes-evenements`, `parametres-financiers`, `mes-documents`, `mes-paiements`, `retours-utilisateurs`, `erreurs`, `pilotage`, `communaute/[id]`, `communaute/mes-contributions`, `communaute/moderation` — **zéro** dans le périmètre). Le bon pattern est `src/app/pilotage/page.tsx:64-77` (session + liste de rôles + `redirect("/")` avant toute requête).
2. **Aucun garde-fou global** : ni `src/middleware.ts` (absent, glob 0), ni `src/app/layout.tsx:55-59` — le layout rend `children` **aussi bien sans session** (`session ? <SuiviErreursClient>{children}</SuiviErreursClient> : children`). Conséquence : les pages du périmètre sont lisibles **par tout visiteur anonyme** en saisissant l'URL, pas seulement par un rôle non autorisé.
3. **Seule barrière actuelle = lien de nav masqué** : `src/components/barre-navigation.tsx:139` filtre les sections via `estAutorise(role, section.table, "lecture")` sur la `MATRICE` (`src/lib/autorisation.ts`). C'est exactement le cas « lien masqué mais URL directe ouverte » signalé en P1 récurrent. La `MATRICE` attendue par page : `relevesBancaires` (`autorisation.ts:257-261` admin/gestionnaire/pilotage), `paiements` (`:54-58`), `lieux` (`:35-39`), `echeances` (`:64-69`), `financements` (`:70-74`), `consentements` (`:113-116` admin/gestionnaire **uniquement**).
4. **Aucun `Cache-Control`** posé dans tout `src/app/**/page.tsx` (grep 0 hit sur `Cache-Control` / `headers()`) — les pages sensibles sont `force-dynamic` (pas de cache Next par défaut, donc risque faible) → P3.

---

## 1. Priorité — `/releves-bancaires` (PII financières)

### `src/app/releves-bancaires/page.tsx`
- **P1 — page.tsx:16-34 : aucune garde serveur, données bancaires sensibles.** Le handler commence directement par `db.select()` (ligne 17) : ni `cookies()`, ni `verifierJetonSession`, ni `redirect`. Rendu : `dateOperation`, `libellé` de ligne bancaire, **`montant`** (l.22), `referenceFacture`, `nomFichier` import (l.27), plus `adherentNom` (l.41-45) et — pire — `listeContacts = select id, nom .from(contacts)` **table entière** (l.48-50) dont les noms sont rendus côté client comme « donateurs suggérés » (`ligne-rapprochement.tsx:146-148`). Atteignable par un visiteur **anon**, un `artiste`, un `mc`, un `editeur` — tous non autorisés par `MATRICE.relevesBancaires`. **Recommandation** : copier `pilotage/page.tsx:64-77` en tête de handler, rôles `["administrateur","gestionnaire","pilotage"]` (aligné `autorisation.ts:257-261`), **avant** la première requête DB ; la `MATRICE` sert déjà de référence, inutile de la dupliquer ailleurs.
- **P3 — page.tsx:48-50 : `SELECT` de la table `contacts` en entier** (projection `id, nom` = minimale, mais volume total) uniquement pour générer des suggestions de rapprochement. **Recommandation** : restreindre aux contacts liés à des cotisations/dons non rapprochés, ou calculer côté serveur et ne passer que les correspondances réelles au composant.
- **P3 — page.tsx:14 (et glob) : pas de `Cache-Control` sur données financières.** `force-dynamic` évite le cache navigateur/CDN par défaut, mais aucun en-tête explicite (`no-store`) n'est posé. **Recommandation** : `headers().set("Cache-Control", "no-store")` (ou `revalidate: 0` + en-tête) une fois la garde posée.
- **INFO — asymétrie API/page** : les routes d'écriture sont **bien** gardées — `src/app/api/releves-bancaires/import/route.ts:15-16` et `.../lignes/[id]/route.ts:16-17` appellent `verifierDroit(request, "relevesBancaires", "ecriture")`. La page de lecture est donc le **seul** point d'entrée non protégé du module : incohérence à corriger en priorité.
- **INFO — périmètre du dossier** : 3 fichiers seulement (`page.tsx`, `import-form.tsx`, `ligne-rapprochement.tsx`) ; les deux composants sont `"use client"` (l.1) et ne font que du `fetch` vers l'API gardée → pas de route `[id]/page.tsx` ni `nouveau/` à auditer ici.

---

## 2. Passe rapide — 5 modules (15 pages)

### `/paiements` — **P1** (montants + noms d'artistes)
- **P1 — `src/app/paiements/page.tsx:8-20`** : handler sans session ; rend `montantSaisi`, `montantCalcule` (l.51-52), `factureRecue`, noms événement/artiste. `MATRICE.paiements` exclut `mc`/`artiste`. → garde `["administrateur","gestionnaire","pilotage"]` en tête.
- **P1 — `src/app/paiements/[id]/page.tsx:17-30`** : `select()` **ligne complète** (toutes colonnes `paiements`) transmise au formulaire client (l.36) + listes complètes `evenements`/`artistes` (l.27-30) + `Chatter` (l.40). Aucune garde. `notFound()` (l.24) OK → 404 propre si id absent, mais **le 404 n'est jamais atteint par un rôle non autorisé : il voit la donnée**.
- **P2 — `src/app/paiements/nouveau/page.tsx:8-11`** : sans garde, expose les noms de tous les événements/artistes ; l'écriture réelle reste bloquée côté API (`verifierDroit`), donc fuite d'annuaire uniquement. → même garde que la liste.

### `/lieux` — **P2** (données non sensibles)
- **P2 — `src/app/lieux/page.tsx:8`** (`db.select().from(lieux)` sans garde) : colonnes nom/ville/capacité — pas de montant ni de PII, mais la table est restreinte en `MATRICE` (`lieux`, `autorisation.ts:35-39`, pas de `artiste`). → garde `["administrateur","gestionnaire","mc"]`.
- **P2 — `src/app/lieux/[id]/page.tsx:19`** (`notFound()` propre, pas de garde) et **`lieux/nouveau/page.tsx`** (formulaire). → même garde.

### `/echeances` — **P1** (montants)
- **P1 — `src/app/echeances/page.tsx:9-12`** : `select()` **table entière** sans garde ; rend `libellé`, `dateEcheance`, **`montant`** (l.36), `alerte`. → garde `["administrateur","gestionnaire","mc","pilotage"]` (`autorisation.ts:64-69`).
- **P1 — `src/app/echeances/[id]/page.tsx:17`** : `select()` ligne complète sans garde (`notFound()` l.23 OK).
- **P2 — `src/app/echeances/nouveau/page.tsx`** : formulaire sans garde (écriture bloquée côté API).

### `/financements` — **P1** (montants publics/obtenus)
- **P1 — `src/app/financements/page.tsx:8`** : `select()` table entière sans garde ; colonnes organisme, **`demandé`**, **`obtenu`**, statut. → garde `["administrateur","gestionnaire","pilotage"]` (`autorisation.ts:70-74`).
- **P1 — `src/app/financements/[id]/page.tsx:16-29`** : `select()` ligne complète transmise au formulaire client (l.29), sans garde ; `notFound()` l.23 propre.
- **P2 — `src/app/financements/nouveau/page.tsx`** : formulaire sans garde.

### `/consentements` — **P1** (PII + RGPD, MATRICE la plus étroite)
- **P1 — `src/app/consentements/page.tsx:9-19`** : sans garde ; rend **nom du contact** (l.15, l.38), type de consentement RGPD, accordé, date. `MATRICE.consentements` = **admin/gestionnaire seulement** (`autorisation.ts:113-116`) : même `pilotage` et `mc` sont exclus → exposition large. → garde `["administrateur","gestionnaire"]`.
- **P1 — `src/app/consentements/[id]/page.tsx:17-35`** : `select()` ligne complète + **table `contacts` entière** (l.26-28, `id, nom`) sans garde ; `notFound()` l.23 propre.
- **P2 — `src/app/consentements/nouveau/page.tsx`** : formulaire sans garde.

---

## Synthèse chiffrée

| Sévérité | Nb | Pages concernées |
|---|---|---|
| **P1** | **9** | `releves-bancaires/page.tsx` ; `paiements/page.tsx`, `paiements/[id]/page.tsx` ; `echeances/page.tsx`, `echeances/[id]/page.tsx` ; `financements/page.tsx`, `financements/[id]/page.tsx` ; `consentements/page.tsx`, `consentements/[id]/page.tsx` |
| **P2** | **7** | `lieux/page.tsx`, `lieux/[id]`, `lieux/nouveau` ; `paiements/nouveau` ; `echeances/nouveau` ; `financements/nouveau` ; `consentements/nouveau` |
| **P3** | **2** | `releves-bancaires/page.tsx:48-50` (table `contacts` en entier) ; `Cache-Control` absent globalement |
| **INFO** | **4** | asymétrie API gardée vs page non gardée (`releves-bancaires`) ; aucun garde global (layout `:55-59` + middleware absent) ; nav masquée seulement (`barre-navigation.tsx:139`) ; `notFound()` 404 propres partout (30 pages) |

**Recommandation unique et réutilisable** : extraire un helper `verifierAccesPage(roles: Role[])` (lecture `cookies()` + `verifierJetonSession` + `redirect("/")`, corps copié sur `pilotage/page.tsx:64-77`) et l'appeler **en première ligne** des 9 handlers P1, en listant les rôles depuis la `MATRICE` existante (`src/lib/autorisation.ts`) pour ne pas dupliquer la matrice. Aucune donnée ne doit être requêtée avant la garde.

*Fin de rapport — lecture seule, aucun fichier code modifié, seul `docs/coord-audit-pages-rsc-20261230.md` créé.*
