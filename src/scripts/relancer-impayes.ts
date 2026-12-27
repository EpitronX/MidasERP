// Lancé chaque matin par le conteneur cron (voir Dockerfile, cible
// "cron"). Planifie une relance (dans la file d'attente pg-boss, voir
// src/lib/file-attente.ts) pour chaque facture validée, en retard de
// paiement et pas entièrement réglée. L'envoi effectif de l'e-mail est
// fait par le worker (traiterRelanceImpayee, src/lib/taches-metier.ts),
// qui revérifie l'état de la facture au moment de l'exécution.
import { planifierRelancesImpayees } from "@/lib/taches-metier";

async function executer() {
  const nombre = await planifierRelancesImpayees();
  console.log(`[relancer-impayes] ${nombre} relance(s) planifiée(s).`);
  process.exit(0);
}

executer().catch((erreur) => {
  console.error("[relancer-impayes] échec :", erreur);
  process.exit(1);
});
