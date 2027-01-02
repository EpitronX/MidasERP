import { redis } from "@/lib/redis";

// Cache applicatif pour les pages publiques à fort trafic (vitrine,
// billetterie) : évite de refrapper Postgres à chaque visite anonyme une
// fois qu'il y a plusieurs répliques de l'app. Best-effort : une erreur
// Redis ne doit jamais empêcher de servir la page, seulement son cache.
export async function avecCache<T>(
  cle: string,
  ttlSecondes: number,
  calcul: () => Promise<T>,
): Promise<T> {
  try {
    const valeur = await redis().get(cle);
    if (valeur !== null) {
      return JSON.parse(valeur) as T;
    }
  } catch {
    // Redis indisponible : on retombe sur le calcul direct.
  }

  const resultat = await calcul();

  try {
    await redis().set(cle, JSON.stringify(resultat), "EX", ttlSecondes);
  } catch {
    // Pas grave si la mise en cache échoue, la page reste servie.
  }

  return resultat;
}

export async function invaliderCache(cle: string): Promise<void> {
  try {
    await redis().del(cle);
  } catch {
    // Best-effort également à l'invalidation.
  }
}
