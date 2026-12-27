import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as registre from "./schema";
import * as metier from "./schema-metier";

const schema = { ...registre, ...metier };

let instance: PostgresJsDatabase<typeof schema> | undefined;

function getDb() {
  if (!instance) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL n'est pas défini");
    }
    // Pool de connexions explicite (absorption des pics de charge, ex.
    // affluence simultanée sur la réservation publique de billets) :
    // postgres.js pool déjà par défaut à 10, valeur reprise ici en dur
    // pour qu'elle soit documentée et ajustable sans changer le code, au
    // lieu d'une limite implicite.
    const tailleMaxPool = Number(process.env.DATABASE_POOL_MAX) || 10;
    instance = drizzle(postgres(connectionString, { max: tailleMaxPool }), {
      schema,
    });
  }
  return instance;
}

export const db = new Proxy({} as PostgresJsDatabase<typeof schema>, {
  get(_target, prop) {
    return Reflect.get(getDb(), prop);
  },
});
