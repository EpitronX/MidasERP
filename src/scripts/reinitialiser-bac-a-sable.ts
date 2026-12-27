// Lancé chaque nuit par le conteneur cron (voir Dockerfile, cible "cron").
// BAC_A_SABLE doit valoir exactement "true" pour que ce script fasse quoi
// que ce soit : c'est la sécurité qui garantit qu'un client réel ne peut
// jamais être vidé par erreur (même variable absente par défaut dans
// docker-compose.yml, voir .env.example).
//
// TRUNCATE ... CASCADE plutôt que des DELETE un par un : un bac à sable
// n'a pas de corbeille ni d'historique à préserver entre deux
// réinitialisations, et CASCADE gère les dépendances entre tables sans
// avoir à les lister dans le bon ordre. N'affecte que les tables listées
// ci-dessous (jamais un DROP SCHEMA, jamais les migrations elles-mêmes).
import { sql } from "drizzle-orm";
import { db } from "../db";
import { peuplerBacASable } from "../db/seed-bac-a-sable";

const TABLES_A_REINITIALISER = [
  "utilisateurs",
  "lieux",
  "artistes",
  "contacts",
  "evenements",
  "evenements_artistes",
  "billets",
  "paiements",
  "mouvements",
  "echeances",
  "financements",
  "adherents",
  "cotisations",
  "budget",
  "materiel",
  "echanges",
  "consentements",
  "documents",
  "questionnaires",
  "archives.lignes",
];

async function reinitialiser() {
  if (process.env.BAC_A_SABLE !== "true") {
    console.log(
      "[reinitialiser-bac-a-sable] BAC_A_SABLE n'est pas \"true\" : ce conteneur n'est pas un bac à sable, rien à faire.",
    );
    return;
  }

  const listeTables = TABLES_A_REINITIALISER.map((t) =>
    t.includes(".") ? t : `"${t}"`,
  ).join(", ");

  await db.execute(sql.raw(`TRUNCATE TABLE ${listeTables} CASCADE;`));
  await peuplerBacASable();

  console.log("[reinitialiser-bac-a-sable] bac à sable réinitialisé.");
}

reinitialiser()
  .then(() => process.exit(0))
  .catch((erreur) => {
    console.error("[reinitialiser-bac-a-sable] échec :", erreur);
    process.exit(1);
  });
