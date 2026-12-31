import { DUREE_CACHE_MS_DEFAUT } from "./registre-cache";
import { z } from "zod";

// Synchronisation de la liste de révocation des jetons API publique
// depuis le registre central vers le conteneur client.
//
// Utilise le même patron que `creerVerificateurRegistre` (TTL mémoire,
// repli silencieux D13, garde-fous HTTPS/zod) mais pour une liste
// (ensemble de jti + cleId) au lieu d'un booléen.
//
// Le registre expose GET /api/cles-api/revocations?clientId=...&depuis=...
// qui retourne : { revocations: [{ jti, cleId, revokeLe }], curseurSuivant }
//
// Côté client : on maintient un Set de jti révoqués + un Map jti→cleId pour
// la révocation par clé. La sync est non bloquante : si le registre est
// injoignable, on retombe sur le cache (borné par TTL) + console.warn.
// JAMAIS de blocage de la vérification de jeton.

// Schéma de validation d'une entrée de révocation (côté client)
const schemaRevocation = z.object({
  jti: z.string().min(1),
  cleId: z.string().uuid(),
  revokeLe: z.string().datetime(),
});

// Schéma de la réponse complète du registre
const schemaReponseRevocations = z.object({
  revocations: z.array(schemaRevocation),
  curseurSuivant: z.string().nullable().optional().default(null),
});

type RevocationEntree = z.infer<typeof schemaRevocation>;

interface CacheRevocations {
  jtisRevokes: Set<string>;
  jtiVersCleId: Map<string, string>;
  dernierSync: number;
  dernierSucces: number;
}

// Instance unique du cache (module singleton)
let cache: CacheRevocations = {
  jtisRevokes: new Set(),
  jtiVersCleId: new Map(),
  dernierSync: 0,
  dernierSucces: 0,
};

// TTL du cache de révocations (par défaut 5 min, borné comme registre-cache)
const DUREE_CACHE_REVOCATIONS_MS = DUREE_CACHE_MS_DEFAUT;

// Fenêtre de grâce pour un cache "valide" (même principe que registre-cache)
const DUREE_GRACE_REVOCATIONS_MS = 5 * 60 * 1000;

/** Réinitialise le cache : réservé aux tests. */
export function __resetCacheRevocationsPourTests(): void {
  cache = {
    jtisRevokes: new Set(),
    jtiVersCleId: new Map(),
    dernierSync: 0,
    dernierSucces: 0,
  };
}

/** Vérifie si un jti est dans la liste de révocation synchronisée. */
export function estJtiRevoque(jti: string): boolean {
  return cache.jtisRevokes.has(jti);
}

/** Vérifie si une cleId a des jetons révoqués (pour révocation par clé). */
export function estCleIdRevoquee(cleId: string): boolean {
  for (const [, cid] of cache.jtiVersCleId) {
    if (cid === cleId) return true;
  }
  return false;
}

/** Retourne la taille du cache (pour tests/observabilité). */
export function tailleCacheRevocations(): number {
  return cache.jtisRevokes.size;
}

/** Retourne l'âge du cache en ms (0 si jamais synchronisé). */
export function ageCacheRevocations(): number {
  if (cache.dernierSync === 0) return -1;
  return Date.now() - cache.dernierSync;
}

/** Interroge le registre pour récupérer les révocations (delta ou complet). */
async function interrogerRegistreRevocations(
  depuis?: number,
): Promise<{ revocations: RevocationEntree[]; curseurSuivant: string | null } | null> {
  const urlRegistre = process.env.REGISTRE_URL;
  const clientId = process.env.CLIENT_ID;
  const cleInterne = process.env.CLES_API_CLE_INTERNE;

  if (!urlRegistre || !clientId || !cleInterne) {
    return null; // non configuré → indisponible
  }

  // Garde-fous HTTPS : aucun appel réseau sur une URL en clair.
  try {
    if (new URL(urlRegistre).protocol !== "https:") {
      return null;
    }
  } catch {
    return null;
  }

  const params = new URLSearchParams({ clientId });
  if (depuis !== undefined) params.set("depuis", String(depuis));

  let reponse: Response;
  try {
    reponse = await fetch(`${urlRegistre}/api/cles-api/revocations?${params}`, {
      signal: AbortSignal.timeout(3000),
      headers: { "x-cle-interne": cleInterne },
    });
  } catch {
    return null; // réseau indisponible
  }

  if (!reponse.ok) {
    return null; // 401/403/503 → indisponible pour le cache
  }

  let corps: unknown;
  try {
    corps = await reponse.json();
  } catch {
    return null;
  }

  const validation = schemaReponseRevocations.safeParse(corps);
  if (!validation.success) {
    return null;
  }

  return validation.data;
}

/**
 * Synchronise la liste de révocation depuis le registre.
 * Non bloquant : en cas d'échec, conserve le cache existant + console.warn.
 * Retourne true si la sync a réussi (nouvelle donnée du registre), false sinon.
 * @param forcer - Si true, ignore le TTL de cache et force une resync (réservé aux tests).
 */
export async function synchroniserRevocations(forcer = false): Promise<boolean> {
  const maintenant = Date.now();

  // Si cache frais (TTL non expiré) et pas de forçage, on ne recontacte pas le registre.
  if (!forcer && cache.dernierSync !== 0 && maintenant - cache.dernierSync < DUREE_CACHE_REVOCATIONS_MS) {
    // Mais si le cache contient des données "valides" (issu d'un succès) et
    // qu'on dépasse la fenêtre de grâce, on force une resync.
    if (cache.dernierSucces !== 0 && maintenant - cache.dernierSucces >= DUREE_GRACE_REVOCATIONS_MS) {
      // On continue pour tenter une resync
    } else {
      return false; // cache frais, pas de resync nécessaire
    }
  }

  // Delta sync : on ne demande que les révocations postérieures au dernier succès
  // (ou au dernier sync si jamais de succès). Si pas de dernier succès, sync complet.
  const depuis = cache.dernierSucces !== 0 ? cache.dernierSucces : undefined;

  const resultat = await interrogerRegistreRevocations(depuis);

  if (!resultat) {
    // Indisponibilité : backoff + grâce bornée (D13)
    cache.dernierSync = maintenant;

    if (
      cache.dernierSucces !== 0 &&
      maintenant - cache.dernierSucces < DUREE_GRACE_REVOCATIONS_MS
    ) {
      console.warn(
        `[jetons-registre] Repli sur cache de révocations (${cache.jtisRevokes.size} jti) — registre indisponible`,
      );
      return false;
    }

    // Au-delà de la grâce : on invalide le cache (fail-closed pour les révocations)
    if (cache.dernierSucces !== 0) {
      console.warn(
        `[jetons-registre] Grâce cache révocations expirée — invalidation (fail-closed)`,
      );
      cache.jtisRevokes.clear();
      cache.jtiVersCleId.clear();
      cache.dernierSucces = 0;
    }
    return false;
  }

  // Succès : on fusionne les nouvelles révocations (delta) dans le cache
  // Note : le registre ne retourne que les jti non expirés, donc pas de purge nécessaire ici.
  let nouveaux = 0;
  for (const rev of resultat.revocations) {
    if (!cache.jtisRevokes.has(rev.jti)) {
      cache.jtisRevokes.add(rev.jti);
      cache.jtiVersCleId.set(rev.jti, rev.cleId);
      nouveaux++;
    }
  }

  cache.dernierSync = maintenant;
  cache.dernierSucces = maintenant;

  if (nouveaux > 0) {
    console.log(
      `[jetons-registre] Sync révocations : +${nouveaux} jti (total ${cache.jtisRevokes.size})`,
    );
  }

  return true;
}

/**
 * Vérifie un jeton contre la liste de révocation synchronisée.
 * Retourne :
 * - true  : jti révoqué (rejet)
 * - false : jti non révoqué (autorisé, sous réserve signature/expiration)
 * - null  : jti absent du payload (jeton ancien, non révocable individuellement)
 */
export function verifierRevocationSync(jti: string | undefined): boolean | null {
  if (!jti) return null; // jeton sans jti : non révocable individuellement
  return cache.jtisRevokes.has(jti);
}