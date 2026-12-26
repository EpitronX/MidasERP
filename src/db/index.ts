import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as registre from "./schema";
import * as metier from "./schema-metier";

const schema = { ...registre, ...metier };

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL n'est pas défini");
}

const client = postgres(connectionString);

export const db = drizzle(client, { schema });
