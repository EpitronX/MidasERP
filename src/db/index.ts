import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as registre from "./schema";
import * as audit from "./schema-audit";
import * as metier from "./schema-metier";
import * as webhooks from "./schema-webhooks";

const schema = { ...registre, ...metier, ...audit, ...webhooks };

let instance: PostgresJsDatabase<typeof schema> | undefined;
let client: ReturnType<typeof postgres> | undefined;

function getDb() {
  if (!instance) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL n'est pas défini");
    }
    const poolMax = Number(process.env.DB_POOL_MAX ?? 10);
    const idleTimeout = Number(process.env.DB_IDLE_TIMEOUT ?? 30);
    client = postgres(connectionString, { max: poolMax, idle_timeout: idleTimeout });
    instance = drizzle(client, { schema });
  }
  return instance;
}

// Arret propre (Phase 1, P1.8) : ferme le pool PostgreSQL. Rejoue sans effet
// si aucune connexion n'a encore ete ouverte.
export async function fermerDb(): Promise<void> {
  if (!client) return;
  const aFermer = client;
  client = undefined;
  instance = undefined;
  await aFermer.end({ timeout: 5 });
}

export const db = new Proxy({} as PostgresJsDatabase<typeof schema>, {
  get(_target, prop) {
    return Reflect.get(getDb(), prop);
  },
});
