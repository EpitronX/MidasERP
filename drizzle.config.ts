import type { Config } from "drizzle-kit";

export default {
  schema: [
    "./src/db/schema.ts",
    "./src/db/schema-metier.ts",
    "./src/db/schema-webhooks.ts",
    "./src/db/schema-audit.ts",
  ],
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
} satisfies Config;
