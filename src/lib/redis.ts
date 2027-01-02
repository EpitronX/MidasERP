import Redis from "ioredis";

// Client Redis partagé (compteur anti-bruteforce, cache des pages
// publiques) : une seule instance par processus, réutilisée par tout
// import de ce module. Nécessaire dès qu'on fait tourner plusieurs
// répliques du même client derrière un répartiteur de charge (cf.
// src/lib/limiteur.ts et src/lib/cache-redis.ts, qui dépendaient jusqu'ici
// d'un état en mémoire propre à chaque instance).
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
