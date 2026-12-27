import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as registre from "./schema";
import * as metier from "./schema-metier";
import * as audit from "./schema-audit";
import * as webhooks from "./schema-webhooks";

const schema = { ...registre, ...metier, ...audit, ...webhooks };

let instance: PostgresJsDatabase<typeof schema> | undefined;

function getDb() {
  if (!instance) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL n'est pas défini");
    }
    instance = drizzle(postgres(connectionString), { schema });
  }
  return instance;
}

export const db = new Proxy({} as PostgresJsDatabase<typeof schema>, {
  get(_target, prop) {
    return Reflect.get(getDb(), prop);
  },
});
