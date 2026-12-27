import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as registre from "./schema";
import * as metier from "./schema-metier";

const schema = { ...registre, ...metier };

let instance: PostgresJsDatabase<typeof schema> | undefined;
let client: ReturnType<typeof postgres> | undefined;

function getDb() {
  if (!instance) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL n'est pas défini");
    }
    client = postgres(connectionString);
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
