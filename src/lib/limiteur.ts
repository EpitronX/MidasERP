import { redis } from "@/lib/redis";

// Limiteur de tentatives partagé entre toutes les répliques de l'app, via
// Redis : remplace l'ancien compteur en mémoire (qui ne protégeait qu'une
// seule instance et se réinitialisait à chaque redémarrage, cf. historique
// de ce fichier). Mêmes noms de fonctions qu'avant, désormais asynchrones.
const TENTATIVES_MAX = 5;
const FENETRE_SECONDES = 15 * 60;

function cleRedis(cle: string): string {
  return `limiteur:${cle}`;
}

export async function estLimite(cle: string): Promise<boolean> {
  const valeur = await redis().get(cleRedis(cle));
  return valeur !== null && Number(valeur) >= TENTATIVES_MAX;
}

export async function enregistrerEchec(cle: string): Promise<void> {
  const client = redis();
  const nombre = await client.incr(cleRedis(cle));
  if (nombre === 1) {
    await client.expire(cleRedis(cle), FENETRE_SECONDES);
  }
}

export async function reinitialiser(cle: string): Promise<void> {
  await redis().del(cleRedis(cle));
}
