import Redis from "ioredis";

// Client Redis partagé, pour le cache des pages publiques à fort trafic
// (src/lib/cache-redis.ts) : une seule instance par processus, réutilisée
// par tout import de ce module. Le compteur anti-bruteforce reste sur
// Postgres (src/lib/limiteur.ts, table compteursRateLimit, T-024) : pas de
// raison de le faire dépendre de Redis en plus.
let instance: Redis | undefined;

export function redis(): Redis {
  if (!instance) {
    const url = process.env.REDIS_URL;
    if (!url) {
      throw new Error("REDIS_URL n'est pas défini");
    }
    instance = new Redis(url, {
      maxRetriesPerRequest: 3,
      lazyConnect: false,
    });
  }
  return instance;
}

export async function redisPret(): Promise<boolean> {
  try {
    const reponse = await redis().ping();
    return reponse === "PONG";
  } catch {
    return false;
  }
}
