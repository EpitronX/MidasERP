# Canaux Support — MidasERP

> Version 1.0 — 2027-01-01 — COORD-B2
> Aligné sur : `docs/sav-modele-operatoire.md` + `docs/assistance-distance.md` existants

---

## 1. Vue d'ensemble des canaux

| Canal | Périmètre | Public cible | Disponibilité | SLA réponse | Outil |
|-------|-----------|--------------|---------------|-------------|-------|
| **Email support** | Questions générales, bugs, facturation | Tous clients | 24/7 (boîte) | N1: 4h ouvrées | Boîte partagée `support@` |
| **Portail client** | Tickets SAV, suivi, historique | Clients authentifiés | 24/7 | N1: 4h ouvrées | `/support` (React) |
| **SAV conteneur** | Incidents techniques, bugs critiques | Clients + équipe | 24/7 (auto) | N2: 1h ouvrées | Registre conteneur + webhook |
| **Équipe MIDAS (éditeur)** | Escalade N3, sécurité, légal | Équipe interne | Jours ouvrés | N3: 30 min | Slack/Teams interne + registre |

---

## 2. Procédure unifiée — Flux ticket

```
[Client] → Email/Portail/SAV → [Registre unifié] → [Triage N1] → [Résolution / Escalade N2/N3] → [Fermeture + Satisfaction]
```

### 2.1 Triage N1 (équipe support / automatisé)
| Critère | Action |
|---------|--------|
| Bug critique (paiement, sécurité, perte données) | → **Escalade immédiate N2** (Slack alerte + registre) |
| Question facturation / usage | → **Réponse N1** (base connaissances + template) |
| Demande fonctionnelle | → **Backlog produit** (lien portail co-construction) |
| Incident conteneur (logs, perf) | → **Escalade N2** (équipe infra) |

### 2.2 Niveaux d'escalade

| Niveau | Équipe | Périmètre | SLA | Canal alerte |
|--------|--------|-----------|-----|--------------|
| **N1** | Support 1er niveau | Réponses standards, templates, base conso | 4h ouvrées | Email/Portail |
| **N2** | Équipe technique (dev/infra) | Bugs, perf, infra, conteneurs | 1h ouvrées | Slack `#support-n2` + registre |
| **N3** | Équipe MIDAS (éditeur) | Sécurité, légal, RGPD, contractualisation | 30 min | Slack `#support-n3` + appel d'astreinte |

---

## 3. Registre unifié — Architecture

### 3.1 Sources d'entrée (fusionnées)
| Source | Format | Intégration |
|--------|--------|-------------|
| Email `support@` | IMAP → parse → ticket | Worker IMAP 5 min |
| Portail `/support` | React form → API | Direct API POST |
| SAV conteneur | Webhook JSON | `POST /api/sav/webhook` |
| Email équipe MIDAS | Forward manuel | Forward → parse |

### 3.2 Modèle ticket unifié
```typescript
interface Ticket {
  id: string;                    // TKT-YYYYMMDD-XXXX
  source: 'email' | 'portail' | 'sav-conteneur' | 'midas-internal';
  client_id: string | null;      // null si prospect
  tier: 'N1' | 'N2' | 'N3';
  categorie: 'bug' | 'question' | 'facturation' | 'securite' | 'legal' | 'feature';
  priorite: 'P1' | 'P2' | 'P3';
  statut: 'ouvert' | 'en_cours' | 'en_attente_client' | 'en_attente_n2' | 'en_attente_n3' | 'resolu' | 'ferme';
  titre: string;
  description: string;
  pieces_jointes: string[];      // URLs stockées
  assigne: string | null;        // user_id équipe
  created_at: Date;
  updated_at: Date;
  resolved_at: Date | null;
  satisfaction_score: 1-5 | null; // sondage post-fermeture
}
```

### 3.3 Stockage
- Table `tickets` (Postgres) — source de vérité
- Index : `client_id`, `statut`, `tier`, `categorie`, `created_at`
- Audit trail complet (création, assignation, changement statut, commentaires)

---

## 4. Procédures par canal

### 4.1 Email `support@`
- Worker IMAP (cron 5 min) → parse RFC822 → extraction pièces jointes → création ticket
- Auto-réponse immédiate : "Votre demande TKT-XXX a été reçue. SLA N1: 4h ouvrées."
- Déduplication : même `client_id` + même `sujet` (hash) < 24h → fusion

### 4.2 Portail client `/support`
- Authentifié (session client) → pré-remplissage `client_id`
- Formulaire : catégorie (dropdown), priorité (auto-suggérée), titre, description, pièces jointes
- Historique tickets client visible (statut, réponses, pièces jointes)
- Sondage satisfaction post-fermeture (1-5 + commentaire optionnel)

### 4.3 SAV conteneur (registre conteneur)
- Webhook `POST /api/sav/webhook` depuis conteneur client
- Payload : `{ event: 'incident'|'resolution', container_id, level: 'critique'|'avertissement', message, logs_url }`
- Création ticket auto : `categorie='bug'`, `priorite='P1'` si critique, `tier='N2'`
- Lien direct vers logs conteneur + métriques

### 4.4 Équipe MIDAS (éditeur) — rôle `editeur`
- Accès registre complet (tous clients, tous tickets)
- Escalade N3 : sécurité (paiement, RGPD, fuite), légal (contractuel), contractualisation
- Registre actions éditeur : horodatage, acteur, action, justification
- Accès conteneur client en lecture seule (debug) via `kubectl`/`docker` selon infra

---

## 5. SLA & Indicateurs

| Indicateur | Cible | Mesure |
|------------|-------|--------|
| **First Response Time (N1)** | ≤ 4h ouvrées | Médiane temps création → 1ère réponse |
| **Resolution Time (N1)** | ≤ 24h ouvrées | Médiane création → résolu |
| **Escalation Rate** | ≤ 15% | Tickets N1 → N2 / Total N1 |
| **N2 Resolution Time** | ≤ 4h ouvrées | Médiane escalade N2 → résolu |
| **N3 Response Time** | ≤ 30 min | Médiane alerte N3 → 1ère action |
| **Customer Satisfaction (CSAT)** | ≥ 4.5/5 | Moyenne sondage post-fermeture |
| **First Contact Resolution (FCR)** | ≥ 70% | Résolu sans escalade / Total |

---

## 6. Base connaissances & Templates

| Template | Usage | Fichier |
|----------|-------|---------|
| Réponse standard "Reçu" | Accusé réception auto | `templates/support/ack.md.hbs` |
| Réponse "Question fréquente" | FAQ (facturation, connexion, import) | `templates/support/faq/*.md.hbs` |
| Escalade N2 | Bug critique / infra | `templates/support/escalade-n2.md.hbs` |
| Escalade N3 | Sécurité / légal | `templates/support/escalade-n3.md.hbs` |
| Fermeture + satisfaction | Fin de ticket | `templates/support/closure.md.hbs` |

---

## 6. Alignement documents existants

| Document existant | Alignement |
|-------------------|------------|
| `docs/sav-modele-operatoire.md` | Modèle SAV complet (archi, rôles, quotas, procédure, SLA, implémenté/en cours) — **Source de vérité procédurale** |
| `docs/assistance-distance.md` | Guide accès équipe MIDAS (principes, registre, conteneur, check-lists, règles d'or) — **Procédures éditeur** |
| `docs/sav-quotas.md` | Quotas SAV (reset mensuel) — Intégré SLA |

### Points de convergence
- **Registre unique** : `tickets` table = source vérité (fusionne SAV conteneur + email + portail)
- **Rôles** : `support` (N1), `dev` (N2), `editeur` (N3) — alignés MATRICE autorisation
- **Quotas** : Reset mensuel SAV (`docs/sav-quotas.md`) → appliqué aux tickets N1
- **Escalade** : N1→N2→N3 = workflow unique (pas de silos)

---

## 7. Procédures d'urgence (Incident P1)

### 7.1 Déclenchement
- Détection : monitoring (Grafana), SAV conteneur, client direct, équipe MIDAS
- Critères P1 : paiement bloqué, fuite données, indisponibilité > 5 min, faille sécurité

### 7.2 Procédure
1. **Alerte immédiate** : Slack `#support-n3` + appel astreinte + email direction
2. **War room** : Canal dédié Slack + vidéo si > 30 min
3. **Communication client** : Statut public (page `/statut`) + email clients impactés (template)
4. **Résolution** : Fix + test + déploiement (canary si possible)
5. **Post-mortem** : Sous 48h (template `templates/postmortem.md.hbs`) → partage équipe + client si impact

---

## 8. Outillage & Intégrations

| Outil | Usage | Intégration |
|-------|-------|-------------|
| **Registre tickets** | Table `tickets` Postgres | Source vérité, API REST `/api/tickets/*` |
| **Email** | Boîte `support@` | Worker IMAP cron 5 min |
| **Portail** | React `/support` | API `/api/tickets/*` |
| **SAV conteneur** | Webhook JSON | `POST /api/sav/webhook` |
| **Slack** | Alertes N2/N3 | Webhooks entrants + bot |
| **Base conso** | Markdown `/docs/support/kb/` | Rendu portail + recherche |
| **Sondage CSAT** | Post-fermeture | Lien email + API `/api/tickets/[id]/satisfaction` |

---

## 9. Gouvernance & Amélioration continue

| Rituel | Fréquence | Participants | Sortie |
|--------|-----------|--------------|--------|
| **Review tickets ouverts** | Hebdo (lundi 10h) | Support + Tech lead | Backlog escalade, SLA risque |
| **Review CSAT** | Mensuel | Support + Product | Plan amélioration FAQ / templates |
| **Review escalades N2/N3** | Mensuel | Tech lead + Éditeur | Post-mortems, patterns, prévention |
| **Mise à jour base conso** | Continue | Support | Nouvelles FAQ, màj templates |

---

*Fin du document — COORD-B2*