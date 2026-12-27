// Tags de cache Next.js (revalidateTag), partagés entre les routes qui
// écrivent dans les tables consommées par un calcul mis en cache et les
// endroits qui calculent ce cache, pour éviter une dépendance croisée
// app -> lib -> app.

// Agrégations du tableau de bord (src/app/pilotage/kpis.ts) : toute écriture
// sur evenements, mouvements, paiements, echeances, budget, adherents ou
// cotisations doit invalider ce tag pour rester à jour immédiatement (le
// cache lui-même n'expire qu'après 30 s, en filet de sécurité).
export const TAG_KPIS_PILOTAGE = "kpis-pilotage";
