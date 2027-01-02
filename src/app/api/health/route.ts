import { sql } from "drizzle-orm";
import { db } from "@/db";
import { verifierSante } from "@/lib/sante";
import { redis } from "@/lib/redis";

// Route publique de sante (Phase 1, P1.7), exemptee de session dans
// src/proxy.ts : utilisee par Docker healthcheck et une supervision externe.
// Ne revele aucun detail interne (pas de message d'erreur SQL).
export const dynamic = "force-dynamic";

export async function GET() {
  // Sonde Redis seulement si REDIS_URL est configuré (scaling horizontal :
  // cache des pages publiques, cf. src/lib/cache-redis.ts) ; sans cette
  // variable, /api/health ne vérifie que Postgres, comme avant.
  const sondeRedis = process.env.REDIS_URL
    ? async () => {
        const reponse = await redis().ping();
        if (reponse !== "PONG") throw new Error("Redis ne répond pas");
      }
    : undefined;

  const resultat = await verifierSante(
    async () => {
      await db.execute(sql`select 1`);
    },
    undefined,
    sondeRedis,
  );

  return Response.json(resultat, {
    status: resultat.statut === "ok" ? 200 : 503,
  });
}
