# Modèle opératoire SAV — MidasERP

> **Public** : équipe support MIDAS (rôle `editeur`), administrateurs clients.
> **Périmètre** : traitement des tickets SAV depuis le registre central vers les conteneurs clients.
> **Sources** : `README.md` (D13, architecture), `src/db/schema.ts` (tables `tickets`, `messages_ticket`, `paliers_tarifs.plafond_tickets_sav_par_mois`, `abonnements.plafond_tickets_sav_negocie`), `docs/runbook-deploiement-prod.md`, `docs/alerting-runbook.md`, `docs/on-call.md`, `.env.example` (nouveau secret `SAV_S2S_CLE_INTERNE`).

---

## 1. Architecture du flux SAV

```
┌──────────────────┐     Proxy /api/support/*     ┌──────────────────┐
│  Conteneur client │ ──────────────────────────► │  Registre central │
│  (interface /support)                         │  (tables SAV)     │
│                                                 │                   │
│  • Création ticket                              │  • tickets        │
│  • Consultation propres tickets                 │  • messages_ticket│
│  • Réponses client                              │  • Quotas par palier           │
└──────────────────┘                              └────────┬─────────┘
                                                           │
                              S2S (équipe MIDAS)            │
                    ┌───────────────────────────────────────┘
                    ▼
           ┌──────────────────┐
           │  Pages /sav      │
           │  (rôle editeur)  │
           │                  │
           │  • Vue globale   │
           │  • Triage/Réponse│
           │  • Résolution    │
           └──────────────────┘
```

### 1.1 Composants

| Composant | Rôle | Détail technique |
|-----------|------|------------------|
| **Tickets clients** | Créés depuis le conteneur client (`/support` → `POST /api/support/tickets` proxy vers registre) | Table `tickets` (registre) : `clientId`, `sujet`, `description`, `statut`, `priorite` |
| **Conversation** | Messages ajoutés par client ou équipe MIDAS | Table `messages_ticket` : `auteur` ∈ {`client`, `editeur`}, `auteurNom` (libre, pas de FK vers `utilisateurs` client) |
| **Proxy** | `/api/support/*` sur conteneur client → registre (en-tête `X-Cle-Interne` = `REGISTRE_SECRET`) | Non bloquant (D13) : repli cache/valeur par défaut/404 si registre absent |
| **Interface équipe** | Pages `/sav/*` sur registre, **réservées au rôle `editeur`** | `verifierDroit(request, "tickets", "lecture|ecriture")` — matrice deny-by-default, **fuite inter-clients fermée** |
| **Authentification S2S** | Secret `SAV_S2S_CLE_INTERNE` (registre only, **implémenté**) | En-tête `x-cle-interne` + comparaison **timing-safe** — distinct de `REGISTRE_SECRET` / `CLES_API_CLE_INTERNE`. **503 si clé absente registre, 401 header invalide** |

> ⚠️ **Isolation** : le registre central n'a **pas accès** à la table `utilisateurs` des conteneurs clients (bases dédiées). `messages_ticket.auteurNom` est une simple étiquette d'affichage.

---

## 2. Rôles & responsabilités

| Acteur | Rôle technique | Périmètre | Accès |
|--------|----------------|-----------|-------|
| **Client (administrateur/gestionnaire)** | Crée/consulte/répond à **ses** tickets | Uniquement tickets de son `clientId` | Conteneur client → `/support` (proxy) |
| **Équipe support MIDAS** | Vue globale, triage, réponse, résolution, escalade | **Tous** les tickets (tous clients) | Registre → `/sav` (rôle `editeur` obligatoire) |
| **COORD1 / Tech Lead** | Décision escalade P1, rollback, communication | Transverse | Selon `docs/on-call.md` |

> **Rôle `editeur`** : créé **uniquement** hors UI via `npm run db:creer-editeur` (`EDITEUR_EMAIL`, `EDITEUR_MOT_DE_PASSE`). Non assignable par un admin client (`utilisateurSchema` l'exclut).

---

## 3. Quotas SAV par palier

| Palier | `plafond_tickets_sav_par_mois` (table `paliers_tarifs`) | Forfait négocié (Custom) |
|--------|----------------------------------------------------------|---------------------------|
| `decouverte` | **0** (pas de SAV inclus) | N/A |
| `essentiel` | **Défini dans seed** (grille association — **provisoire, à valider opérateur**) | N/A |
| `pro` | **Défini dans seed** (grille association — **provisoire, à valider opérateur**) | N/A |
| `custom` | NULL (palier Custom) | `abonnements.plafond_tickets_sav_negocie` (prioritaire si renseigné) — **quotas tiers_lieu/auto_entrepreneur/comedy_clubs : réplique association, plafonds proposés — à valider opérateur** |

**Dépassement** : facturation en régie (`ticketsSavEnRegie` dans `src/lib/sav-quota.ts`). Alerte au client à 80 % du quota.

> **Note** : valeurs exactes du seed à vérifier dans `npm run db:seed` (grille `paliers_tarifs`). Documenter ici une fois confirmées.

---

## 4. Procédure opératoire

### 4.1 Triage (réception → qualification)

| Étape | Action | Responsable | Délai cible |
|-------|--------|-------------|-------------|
| **1. Réception** | Ticket créé par client → statut `ouvert`, priorité `normale` (défaut) | Système | Immédiat |
| **2. Première lecture** | Lecture sujet/description, vérification palier/quotas | Support MIDAS (`editeur`) | **< 1 h ouvrée** (P1 : < 15 min) |
| **3. Qualification** | Ajustement `priorite` (`basse`/`normale`/`haute`/`bloquante`), assignation interne (libre, pas de champ dédié) | Support MIDAS | < 2 h ouvrées |
| **4. Accusé réception** | Premier message `auteur=editeur` : « Ticket reçu, qualification en cours » | Support MIDAS | < 4 h ouvrées |

> **Règle** : tout ticket `priorite=bloquante` → alerte P1 immédiate (`docs/alerting-runbook.md`), COORD1 notifié.

### 4.2 Réponse & investigation

| Action | Détail |
|--------|--------|
| **Réponse standard** | Message `auteur=editeur` via `/sav/tickets/[id]/repondre` — visible côté client dans `/support` |
| **Demande d'infos** | Préciser reproduction, logs, captures d'écran — pas d'accès direct au conteneur client sans consentement (§6) |
| **Diagnostic local** | Si reproductible : test sur instance démo / staging (jamais sur prod client sans accord) |
| **Escalade technique** | Si cause code/infra : bascule vers équipe dev (COORD1/Tech Lead) — ticket reste ouvert, statut `en_cours` |

### 4.3 Résolution

| Statut | Condition | Action |
|--------|-----------|--------|
| `resolu` | Correctif appliqué / contournement validé / réponse fournie | Message `editeur` : « Résolu — [résumé] » + passage `resolu` |
| `ferme` | Client confirme ou **auto-fermeture après 7 j sans réponse** (règle à implémenter/cron) | Passage `ferme` — réouverture possible par nouveau message client |

> **Auto-fermeture** : non implémentée à ce jour — à ajouter via cron (quotidien, tickets `resolu` > 7 j → `ferme`).

### 4.4 Escalade (P1/P2)

| Niveau | Déclencheur | Action | Référence |
|--------|-------------|--------|-----------|
| **P1** | Service down, données menacées, priorité `bloquante` | Ack < 5 min, COORD1 + DevOps immédiat, DBA si base | `docs/alerting-runbook.md` §1, `docs/on-call.md` §2 |
| **P2** | Dégradation marquée, quota SAV dépassé récurrent | Ack < 30 min, Tech Lead si non résolu 1 h | `docs/alerting-runbook.md` §1 |
| **Métier** | Demande hors périmètre (dev spécifique, formation) | Qualification → proposition commerciale / formation / renvoi doc | Processus interne MIDAS |

---

## 5. SLA cibles (**PROPOSITION À VALIDER**)

| Priorité | Temps 1ʳᵉ réponse | Temps résolution | Disponibilité |
|----------|-------------------|------------------|---------------|
| **P1** (bloquante) | **4 h ouvrées** | **1 jour ouvré** | 9 h–18 h (lun-ven) + astreinte P1 24/7 (`docs/on-call.md`) |
| **P2** (haute) | **1 jour ouvré** | **3 jours ouvrés** | 9 h–18 h (lun-ven) |
| **P3** (normale/basse) | **3 jours ouvrés** | **10 jours ouvrés** | 9 h–18 h (lun-ven) |

> ⚠️ **Ces SLA sont une proposition** — à valider avec la direction / contrat client. Non contractuels tant que non signés.
> **Hors heures ouvrées** : seule la P1 déclenche l'astreinte (`docs/on-call.md` §1). P2/P3 traités au retour.

### 5.1 Métriques de suivi

| Indicateur | Cible | Source |
|------------|-------|--------|
| Taux 1ʳᵉ réponse dans SLA | ≥ 90 % | Requête `tickets` + `messages_ticket` (premier `editeur`) |
| Taux résolution dans SLA | ≥ 85 % | Idem + statut `resolu`/`ferme` |
| Tickets ouverts > 30 j | 0 | Dashboard `/sav` |
| Quota SAV dépassé (alerte 80 %) | 0 non traité | Cron quotidien + notification |

---

## 6. Canaux de communication

| Canal | Usage | Public |
|-------|-------|--------|
| **Interface `/support` (conteneur client)** | Création, consultation, réponse tickets | Client (admin/gestionnaire) |
| **Interface `/sav` (registre)** | Vue globale, triage, réponse, stats | Équipe MIDAS (`editeur`) |
| **Email** | Notification création/réponse (si `BREVO_CLE_API_TRANSACTIONNEL` configuré) | Client + support (copie) |
| **Slack `#support`** | Coordination interne, escalade | Équipe MIDAS |
| **Statuspage** | Communication incident P1 > 15 min | Clients (périmètre ciblé) |

> **Règle** : **aucun secret** (mots de passe, clés API, tokens) dans les tickets ni emails. Voir `docs/assistance-distance.md` §5.

---

## 7. Clôture & satisfaction

1. **Résolution confirmée** : passage `resolu` + message récapitulatif.
2. **Auto-fermeture** : après 7 j sans réponse client → `ferme` (cron à implémenter).
3. **Enquête satisfaction** : **non implémentée** — à ajouter (optionnel, lien vers questionnaire public `/repondre/[id]` modèle « Satisfaction »).
4. **Rapport mensuel** : volume par palier, par priorité, SLA respectés, sujets récurrents → revue COORD1 + Tech Lead.

---

## 8. Renvois vers assistance à distance

| Situation | Document | Section |
|-----------|----------|---------|
| Accès DB client pour diagnostic | `docs/assistance-distance.md` | §3.2 |
| Consultation logs conteneur client | `docs/assistance-distance.md` | §3.3 |
| Relance cron / tâches planifiées | `docs/assistance-distance.md` | §3.4 |
| Restauration sauvegarde | `docs/assistance-distance.md` | §3.5 + `docs/runbooks/backup-restore.md` |
| Règles d'or (secrets, traçabilité, consentement) | `docs/assistance-distance.md` | §5 |

---

## 9. Points « en cours d'ajout par agent parallèle »

| Sujet | Statut | Impact SAV |
|-------|--------|------------|
| Secret `SAV_S2S_CLE_INTERNE` | **Implémenté** (registre only, timing-safe) | Auth S2S registre, 503 si clé absente, 401 header invalide |
| Pages `/sav` réservées `editeur` | **Implémenté** | RBAC matrice, UI triage/réponse, fuite inter-clients fermée |
| Quotas `plafond_tickets_sav_par_mois` seedés | **Grilles provisoires — à valider opérateur** | §3 : valeurs association documentées, tiers_lieu/auto_entrepreneur/comedy_clubs = réplique association + plafonds proposés |
| Auto-fermeture 7 j | Non implémentée | §4.3 : à ajouter via cron |
| Enquête satisfaction | Non implémentée | §7 : optionnelle via questionnaires |

---

## 10. Références croisées

| Document | Rôle |
|----------|------|
| `docs/assistance-distance.md` | Procédures d'accès conteneur client pour l'équipe MIDAS |
| `docs/runbook-deploiement-prod.md` | Provisionnement client, quotas injectés |
| `docs/alerting-runbook.md` | Gestion incidents P1/P2/P3, escalade |
| `docs/on-call.md` | Rôles astreinte, contacts, communication |
| `docs/runbooks/secret-rotation.md` | Rotation `SAV_S2S_CLE_INTERNE` (trimestriel, 90 j) |
| `docs/upgrade-process.md` | Fenêtres maintenance (pas de déploiement pendant incident P1) |
| `README.md` | Architecture D13, quotas, limites connues |
| `AGENTS.md` | Conventions, matrice RBAC, commandes |

---

*Dernière mise à jour : 31/12/2026 — basé sur `phase-2-conception-design`. SLA **proposition à valider**. Ce modèle est vivant : tout retour d'exploitation doit y être intégré.*