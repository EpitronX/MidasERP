// Lancé une fois par semaine par le conteneur cron (lundi matin, voir
// Dockerfile cible "cron"). Calcule l'activité de la semaine précédente
// (lundi à dimanche) côté conteneur client, et la remonte au registre
// central (REGISTRE_URL + CLIENT_ID), qui calcule et stocke le Health
// Score (D13 : non bloquant, absence de REGISTRE_URL/CLIENT_ID = le
// script ne fait rien, cas du bac à sable ou d'un développement local
// sans registre).
//
// Proxy d'usage retenu : nombre d'enregistrements créés dans la semaine,
// tous types confondus, sur les tables qui reflètent le mieux une
// utilisation active de l'outil (pas de suivi de connexion existant dans
// le modèle actuel). Liste volontairement limitée aux tables qui
// correspondent à une action métier initiée par un humain (pas les tables
// techniques ou de configuration).
import { and, count, gte, lt, type Column } from "drizzle-orm";
import { PgTable } from "drizzle-orm/pg-core";
import { db } from "@/db";
import {
  artistes,
  billets,
  contacts,
  documents,
  evenements,
  lieux,
  questionnaires,
} from "@/db/schema-metier";

// Seules les tables dotées d'un horodatage de création fiable (pas une
// date métier modifiable par l'utilisateur, ex. "date_versement" ou
// "date_echeance") : voir schema-metier.ts. billets utilise dateAchat
// (même rôle, horodaté automatiquement à la création).
const TABLES_SUIVIES: { table: PgTable; colonneCreation: Column }[] = [
  { table: evenements, colonneCreation: evenements.createdAt },
  { table: billets, colonneCreation: billets.dateAchat },
  { table: contacts, colonneCreation: contacts.createdAt },
  { table: lieux, colonneCreation: lieux.createdAt },
  { table: artistes, colonneCreation: artistes.createdAt },
  { table: documents, colonneCreation: documents.createdAt },
  { table: questionnaires, colonneCreation: questionnaires.createdAt },
];

function lundiDeLaSemaine(reference: Date): Date {
  const jour = reference.getUTCDay();
  const decalage = jour === 0 ? 6 : jour - 1;
  const lundi = new Date(reference);
  lundi.setUTCDate(reference.getUTCDate() - decalage);
  lundi.setUTCHours(0, 0, 0, 0);
  return lundi;
}

function versDateIso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

async function compterActivite(debut: Date, fin: Date): Promise<number> {
  let total = 0;
  for (const { table, colonneCreation } of TABLES_SUIVIES) {
    const [ligne] = await db
      .select({ nombre: count() })
      .from(table)
      .where(and(gte(colonneCreation, debut), lt(colonneCreation, fin)));
    total += ligne?.nombre ?? 0;
  }
  return total;
}

async function signalerActivite() {
  const urlRegistre = process.env.REGISTRE_URL;
  const clientId = process.env.CLIENT_ID;
  if (!urlRegistre || !clientId) {
    console.log("[signaler-activite] REGISTRE_URL/CLIENT_ID absent, rien à faire.");
    return;
  }

  const lundiCetteSemaine = lundiDeLaSemaine(new Date());
  const lundiSemaineDerniere = new Date(lundiCetteSemaine);
  lundiSemaineDerniere.setUTCDate(lundiSemaineDerniere.getUTCDate() - 7);

  const nbEnregistrementsCrees = await compterActivite(
    lundiSemaineDerniere,
    lundiCetteSemaine,
  );

  try {
    const reponse = await fetch(`${urlRegistre}/api/sante/activite`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientId,
        semaine: versDateIso(lundiSemaineDerniere),
        nbEnregistrementsCrees,
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!reponse.ok) {
      console.error(`[signaler-activite] registre a refusé (${reponse.status}).`);
      return;
    }
    console.log(
      `[signaler-activite] semaine du ${versDateIso(lundiSemaineDerniere)} : ${nbEnregistrementsCrees} enregistrement(s) remontés.`,
    );
  } catch (erreur) {
    console.error("[signaler-activite] registre injoignable :", erreur);
  }
}

signalerActivite().catch((erreur) => {
  console.error("[signaler-activite] échec :", erreur);
  process.exit(1);
});
