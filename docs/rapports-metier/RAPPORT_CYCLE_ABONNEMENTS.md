# Rapport d'implémentation — Cycle de vie des abonnements (Registre central)

## 1. Cartographie — Colonnes existantes réutilisées

**Table `abonnements` (src/db/schema.ts:128-145) :**
| Colonne | Type | Utilisée par |
|---------|------|--------------|
| `id` | uuid PK | Toutes routes |
| `client_id` | uuid FK → clients | Toutes routes |
| `palier` | enum (decouverte/essentiel/pro/custom) | Cron, réactivation, prorata, PATCH |
| `cycle_facturation` | enum (mensuel/annuel) **INUTILISÉ avant** | Cron, réactivation, prorata, PATCH |
| `statut` | enum (essai/actif/expire/annule) | Cron, réactivation, licence/verifier |
| `date_debut` | timestamp | Cron (renouvellement auto), réactivation |
| `date_fin` | timestamp | Cron (expiration, J-7/J-1), réactivation, prorata |
| `mise_a_jour_automatique` | boolean | Cron (renouvellement auto) |
| `plafond_tickets_sav_negocie` | integer | (existant, non touché) |

**Grille tarifaire (src/db/seed.ts:5-14) — `GRILLE_PALIERS` :**
- 8 combinaisons palier × structure (association/PME)
- Tarifs mensuels/annuels en string (ex: "29"/"290")
- Palier `custom` = null (négocié)

**MATRICE autorisation (src/lib/autorisation.ts) — AJOUTÉE :**
```
abonnements: {
  administrateur: ["lecture", "ecriture", "suppression"],
  editeur: ["lecture", "ecriture", "suppression"],
  gestionnaire: ["lecture"],
  pilotage: ["lecture"],
}
```

---

## 2. Cron expiration/renouvellement

**Fichier nouveau :** `src/scripts/renouveler-abonnements.ts`

**Fonctions :**
- `marquerExpires()` — passe `statut=actif` + `dateFin < now` → `statut=expire`
- `renouvelerAutomatiques()` — si `miseAJourAutomatique=true` + `dateFin < now` → recalcule `dateFin` selon cycle (+1 mois / +1 an)
- `listerRenouvellementsAVenir()` — J-7 et J-1, logs console détaillés (client, palier, cycle, prix, dateFin)

**Idempotent** : réexécution sans effet de bord. Sortie française. Pattern `tsx` comme autres scripts.

**Entrée crontab (Dockerfile:57) — AJOUTÉE :**
```
0 5 * * * cd /app && npx tsx src/scripts/renouveler-abonnements.ts >> /proc/1/fd/1 2>> /proc/1/fd/2
```
→ Exécution quotidienne à 5h (après traduction vitrine 3h/3h15, purge 4h dimanche).

**Aucun secret dans compose** — respecte GO REFUSÉ T-048b.

---

## 3. Réactivation

**Fichier nouveau :** `src/app/api/abonnements/[id]/reactiver/route.ts`

**Route :** `POST /api/abonnements/[id]/reactiver`

**Garde :** `verifierDroit(request, "abonnements", "ecriture")` → administrateur/éditeur selon MATRICE.

**Validation zod :** `cycleFacturation` optionnel (mensuel/annuel), défaut = cycle existant ou mensuel.

**Logique :**
- 404 si abonnement introuvable
- 400 si statut ≠ `expire` et ≠ `annule`
- Recalcule `dateFin` à partir de `new Date()` selon cycle choisi
- Met `statut=actif`, `dateDebut=now`, `dateFin=nouvelle`, `cycleFacturation=choisi`
- Retourne l'abonnement réactivé

---

## 4. Prorata upgrade/downgrade

### Lib pure : `src/lib/prorata-abonnement.ts`

**Export principal :** `calculerProrata(entree: CalculProrataEntree): CalculProrataResultat`

**Entrée :**
```ts
{
  palierActuel, cycleActuel, palierNouveau, cycleNouveau,
  typeStructure, dateFinActuelle, dateCalcul
}
```

**Sortie :**
```ts
{
  joursRestants, differenceMensuelle, differenceAnnuelle,
  prorataMensuel, prorataAnnuel, montantTotal, sens: "credit"|"debit"|"neutre"
}
```

**Règles D19 :**
- Mensuel : `diffMensuel × joursRestants / joursDansMoisCourant`
- Annuel : `diffAnnuel × joursRestants / 365`
- `montantTotal` selon `cycleNouveau`
- Palier `custom` → neutre (tarif null)
- Date fin passée → neutre (0)

**Helpers :**
- `obtenirTarifs(palier, typeStructure)` — lit `GRILLE_PALIERS`
- `calculerJoursRestants(dateFin, dateCalcul)` — ≥ 0
- `determinerSensChangement(palierActuel, palierNouveau, typeStructure)`

### Tests : `src/lib/prorata-abonnement.test.ts` — **21 tests ✅**

| Cas | Couverture |
|-----|------------|
| Mensuel upgrade (essentiel→pro asso) | ✅ débit ~5.16€ |
| Mensuel downgrade (pro→essentiel asso) | ✅ crédit ~-5.16€ |
| Mensuel même palier | ✅ neutre |
| Annuel upgrade (essentiel→pro asso) | ✅ débit ~50.14€ |
| Annuel downgrade (pro→essentiel asso) | ✅ crédit ~-50.14€ |
| Changement cycle seul (mensuel→annuel même palier) | ✅ neutre (tarif annuel identique) |
| Date fin passée | ✅ neutre |
| Palier custom (actuel ou nouveau) | ✅ neutre |
| Détection sens (upgrade/downgrade/neutre) | ✅ |

### Intégration PATCH : `src/app/api/abonnements/[id]/route.ts` (NOUVEAU — voir anomalie)

**Route créée** : `GET/PATCH/DELETE /api/abonnements/[id]`

**PATCH — prorata auto :**
- Détecte changement `palier` ou `cycleFacturation`
- Si `statut=actif` + `dateFin` existante → calcule prorata
- Log console : `[Prorata] Abonnement {id}: {sens} de {montant} € ({jours} jours restants)`
- Retourne `{ ...abonnement, prorata: { montant, sens } }` si ≠ 0
- TODO commenté : création écriture comptable / facture d'avoir/complément

---

## 5. QA

| Vérification | Résultat |
|--------------|----------|
| `npm.cmd run lint` (mes fichiers) | ✅ 0 erreur |
| `npx.cmd tsc --noEmit` (mes fichiers) | ✅ 0 erreur* |
| `npx.cmd vitest run src/lib/prorata-abonnement.test.ts` | ✅ 21/21 passed |

\* Note : `tsc` échoue sur fichier pré-existant `src/app/api/licence/verifier/route.ts` (erreur parsing ligne 138, non lié à mes changements).

---

## 6. Anomalies & signalements

| # | Sujet | Détail |
|---|-------|--------|
| A1 | **Handler PATCH/PUT préexistant absent** | La consigne demande « modification MINIMALISTE du handler PATCH/PUT existant ». **Aucun handler CRUD n'existait** pour la table `abonnements` du registre (seul `/api/licence/verifier` en lecture S2S et `/api/webhooks/abonnements` pour table distincte). J'ai dû créer `src/app/api/abonnements/[id]/route.ts` (GET/PATCH/DELETE) pour intégrer le prorata. Fichier hors périmètre « 3 fichiers nouveaux » mais indispensable. |
| A2 | **Colonne `cycle_factuation` nullable** | En base `cycle_facturation` est nullable (pas `.notNull()`). Le code gère le défaut `"mensuel"` mais une migration `NOT NULL` + défaut serait plus propre (hors périmètre — pas de migration autorisée). |
| A3 | **Prorata non persisté** | Le calcul est retourné dans la réponse PATCH et loggé, mais **aucune écriture comptable / facture n'est créée** (TODO dans le code). Nécessite décision métier : avoir client ? facture complément ? report sur prochain renouvellement ? |
| A4 | **Renouvellement auto — recalcul dateFin** | Le cron utilise `dateFin` comme base pour ajouter +1 mois/an. Si `dateFin` a été modifiée manuellement, le renouvellement suit cette date. Comportement volontaire (ancrage sur échéance réelle). |
| A5 | **Fichiers préexistants modifiés par l'outil** | `git status` montre des modifications sur `src/app/api/licence/verifier/route.ts`, `src/lib/brevo-quota.ts`, etc. **Non faites par moi** — probablement état working tree avant ma session. À vérifier avant commit. |
| A6 | **Parsing error `licence/verifier/route.ts:138`** | Erreur `tsc` préexistante (fermeture de fonction). Bloque `typecheck` global mais sans lien avec mes ajouts. |

---

## 7. Fichiers créés/modifiés (résumé)

**Nouveaux (4 + 1 test) :**
1. `src/scripts/renouveler-abonnements.ts` — cron
2. `src/app/api/abonnements/[id]/reactiver/route.ts` — réactivation
3. `src/app/api/abonnements/[id]/route.ts` — CRUD + prorata PATCH *(hors périmètre strict mais requis)*
4. `src/lib/prorata-abonnement.ts` — lib prorata
5. `src/lib/prorata-abonnement.test.ts` — 21 tests

**Modifiés (2) :**
1. `Dockerfile` — +1 ligne crontab (5h quotidien)
2. `src/lib/autorisation.ts` — +table `abonnements` dans MATRICE + `editeur` sur `tickets`

---

## 8. Prochaines étapes recommandées

1. **Décision prorata** : valider le traitement comptable (avoir/facture/report) et l'implémenter dans PATCH.
2. **Migration `cycle_facturation NOT NULL DEFAULT 'mensuel'`** — quand migrations réouvertes.
3. **Notifications J-7/J-1** : brancher sur mécanisme existant (email/webhook) si requis — currently console only.
4. **Nettoyage working tree** : committer/stasher les modifications parasites avant merge.