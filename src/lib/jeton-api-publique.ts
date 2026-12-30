import {
  createPrivateKey,
  createPublicKey,
  randomUUID,
  sign as signerEd25519,
  verify as verifierEd25519,
} from "crypto";

// Jeton de l'API publique (D1) : signé par le registre central (clé
// privée Ed25519, API_PUBLIQUE_CLE_PRIVEE, jamais sur un conteneur
// client), vérifié par chaque conteneur client avec la clé publique
// correspondante (API_PUBLIQUE_CLE_PUBLIQUE, injectée à la provision,
// voir scripts/provisionner-client.sh). Ni chiffré ni confidentiel :
// seule l'intégrité importe, comme un jeton de session classique.
// Format volontairement simple (données.signature, base64url), sur le
// même principe que creerJetonSession dans src/lib/auth.ts, plutôt
// qu'une bibliothèque JWT complète (aucune n'est déjà une dépendance du
// projet).
const DUREE_JETON_MS = 1000 * 60 * 60; // 1 heure

export type JetonApiPublique = {
  /** Identifiant unique du jeton (T-023), obligatoire pour tout jeton
   *  émis après déploiement de la liste de révocation. Présent dans les
   *  jetons émis avant : optionnel, voir verifierJetonApiPublique. */
  jti?: string;
  clientId: string;
  scopes: string[];
  /** Expiration absolue (epoch ms) : c'est l'`exp` du jeton. */
  expiresAt: number;
};

// --- Liste de révocation (T-023) ---------------------------------------
//
// La signature Ed25519 seule ne permet pas d'invalider un jeton déjà
// émis : révoquer une clé (`clesApi.revoqueeLe`) empêche seulement les
// nouveaux tirages (POST /api/cles-api/jeton), mais les jetons en cours
// de vie restaient acceptés jusqu'à `exp`. Chaque jeton porte donc un
// `jti` unique ; la révocation l'inscrit ici et toute vérification le
// rejette.
//
// Limites connues (même modèle que src/lib/limiteur.ts) : store en
// mémoire, local au processus, remis à zéro au redémarrage et non
// partagé entre instances. Une révocation n'est donc effective que sur
// l'instance qui l'a enregistrée — propagation multi-instances (store
// partagé Postgres/Redis, ou route de révocation sur le conteneur client)
// à trancher côté coordination.
const PLAFOND_REVOCATIONS = 5000;

type EntreeRevocation = { exp: number };

const revocations = new Map<string, EntreeRevocation>();

/** Purge les entrées déjà expirées (TTL aligné sur `exp` : une
 *  révocation n'a plus d'objet une fois le jeton de toute façon mort) et
 *  applique le plafond en évacuant les entrées les plus anciennes. */
function nettoyerRevocations(): void {
  const maintenant = Date.now();
  for (const [jti, entree] of revocations) {
    if (entree.exp <= maintenant) revocations.delete(jti);
  }
  while (revocations.size > PLAFOND_REVOCATIONS) {
    const plusAncien = revocations.keys().next().value;
    if (plusAncien === undefined) break;
    revocations.delete(plusAncien);
  }
}

/** Révoque immédiatement un jeton déjà émis : son `jti` est inscrit dans
 *  la liste et toute vérification ultérieure le rejettera jusqu'à `exp`.
 *  Renvoie false si le jeton est déjà expiré (rien à faire) ou s'il n'a
 *  pas de `jti` (jeton ancien, non révocable individuellement). */
export function revoquerJetonApiPublique(payload: JetonApiPublique): boolean {
  if (!payload.jti) return false;
  if (payload.expiresAt <= Date.now()) return false;
  nettoyerRevocations();
  revocations.set(payload.jti, { exp: payload.expiresAt });
  return true;
}

/** Nombre de révocations vivantes (diagnostic/tests). */
export function nombreRevocations(): number {
  nettoyerRevocations();
  return revocations.size;
}

/** Vide la liste : réservé aux tests (isolation) et au redémarrage. */
export function reinitialiserRevocations(): void {
  revocations.clear();
}

function clePrivee() {
  const pem = process.env.API_PUBLIQUE_CLE_PRIVEE;
  if (!pem) {
    throw new Error("API_PUBLIQUE_CLE_PRIVEE n'est pas défini");
  }
  return createPrivateKey(pem);
}

function clePublique() {
  const pem = process.env.API_PUBLIQUE_CLE_PUBLIQUE;
  if (!pem) {
    throw new Error("API_PUBLIQUE_CLE_PUBLIQUE n'est pas défini");
  }
  return createPublicKey(pem);
}

export function signerJetonApiPublique(
  clientId: string,
  scopes: string[],
  dureeMs: number = DUREE_JETON_MS,
): { jeton: string; expiresAt: number } {
  const payload: JetonApiPublique = {
    jti: randomUUID(),
    clientId,
    scopes,
    expiresAt: Date.now() + dureeMs,
  };
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = signerEd25519(
    null,
    Buffer.from(data),
    clePrivee(),
  ).toString("base64url");
  return { jeton: `${data}.${signature}`, expiresAt: payload.expiresAt };
}

export function verifierJetonApiPublique(
  jeton: string,
): JetonApiPublique | null {
  const [data, signature] = jeton.split(".");
  if (!data || !signature) return null;

  let signatureValide: boolean;
  try {
    signatureValide = verifierEd25519(
      null,
      Buffer.from(data),
      clePublique(),
      Buffer.from(signature, "base64url"),
    );
  } catch {
    return null;
  }
  if (!signatureValide) return null;

  let payload: JetonApiPublique;
  try {
    payload = JSON.parse(
      Buffer.from(data, "base64url").toString(),
    ) as JetonApiPublique;
  } catch {
    return null;
  }

  if (payload.expiresAt < Date.now()) return null;

  // Liste de révocation (T-023) : un jeton dont le jti est inscrit est
  // rejeté immédiatement, même si la signature et l'expiration sont
  // toujours bonnes. Comportement documenté pour un jti absent (jetons
  // émis avant déploiement, ou falsifiés — la signature protège) : le
  // jeton reste accepté, il expire au plus tard 1 h après son émission et
  // n'est pas révocable individuellement ; le rejeter casserait sans
  // préavis les jetons en circulation lors de la mise en production.
  if (payload.jti) {
    nettoyerRevocations();
    if (revocations.has(payload.jti)) return null;
  }

  return payload;
}
