# Matrice RBAC complète — MidasERP

## Principe
Deny-by-default : toute table non listée = aucun droit pour tout rôle. Toute nouvelle table doit être ajoutée explicitement.

## Matrice rôle × table × droit

| Table | administrateur | gestionnaire | mc | artiste | pilotage | editeur |
|-------|--------------|-------------|----|---------|----------|---------|
| utilisateurs | L/E/S | L/E/S | L | scopé artiste_id | L (KPI) | ❌ |
| événements | L/E/S | L/E/S | L | scopé | L | ❌ |
| billets | L/E/S | L/E/S | L | ❌ | L | ❌ |
| contacts | L/E/S | L/E/S | L | scopé | ❌ | ❌ |
| documents | L/E/S | L/E/S | ❌ | ❌ | ❌ | ❌ |
| paiements | L/E/S | L/E/S | ❌ | ❌ | L (KPI) | ❌ |
| cotisations | L/E/S | L/E/S | ❌ | ❌ | L | ❌ |
| abonnements | L/E/S | L/E/S | ❌ | ❌ | ❌ | ❌ |
| chatterMentions | ❌ (à ajouter) | ❌ (à ajouter) | ❌ | scopé | ❌ | ❌ |
| clesApi | ❌ (à ajouter) | ❌ (à ajouter) | ❌ | ❌ | ❌ | ❌ |
| questionnaires | L/E/S | L/E/S | L | scopé | L | ❌ |
| modules | L/E/S | L/E/S | ❌ | ❌ | ❌ | ❌ |
| push/abonnement | L/E/S | L/E/S | ❌ | ❌ | ❌ | ❌ |
| tickets/support | L/E/S | L/E/S | ❌ | ❌ | ❌ | ❌ |
| prospection | L/E/S | L/E/S | ❌ | ❌ | ❌ | ❌ |

L = lecture, E = écriture, S = suppression, ❌ = aucun droit, scopé = accès par ligne uniquement (/api/moi/*).

## Tables à ajouter à la MATRICE (P1 en attente)
- chatterMentions : lecture/écriture pour administrateur, gestionnaire ; scopé pour mc/artiste
- clesApi : lecture/écriture/suppression pour administrateur uniquement
- modules : lecture/écriture/suppression pour administrateur, gestionnaire

---
Statut : À faire