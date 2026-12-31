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
// `jti` unique ; la révocation l'inscrit ici et la liste est consultée
// aux deux bornes du jeton :
//
// - à l'émission (`signerJetonApiPublique`) : purge des entrées mortes
//   et refus défensif de réémettre un `jti` déjà révoqué ;
// - à chaque vérification (`verifierJetonApiPublique`) : rejet du `jti`
//   inscrit, avant tout retour de payload.
//
// Garanties fail-closed : une révocation vivante n'est jamais supprimée
// silencieusement (pas d'éviction au plafond — voir mode saturé), et un
// payload signé mais mal formé (expiration non finie, scopes non
// tableaux, jti absent du type attendu) est refusé plutôt qu'accepté.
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
 *  révocation n'a plus d'objet une fois le jeton de toute façon mort).
 *
 *  Ne supprime JAMAIS une entrée vivante : au-delà du plafond, c'est le
 *  mode saturé qui prend le relais (insertion refusée + vérification en
 *  coupure globale), jamais une éviction silencieuse qui laisserait un
 *  jeton révoqué reprendre vie (fail-open). */
function nettoyerRevocations(): void {
  const maintenant = Date.now();
  for (const [jti, entree] of revocations) {
    if (entree.exp <= maintenant) revocations.delete(jti);
  }
}

/** Mode saturé : la liste a atteint son plafond alors que toutes les
 *  entrées sont encore vivantes (l'insertion est refusée au-delà, la
 *  taille ne dépasse donc jamais PLAFOND_REVOCATIONS). Tant que la
 *  saturation dure — les entrées expirant au plus tard à leur `exp`,
 *  donc en moins d'une heure puisque toute émission est bornée — la
 *  vérification rejette TOUS les jetons : coupure globale temporaire,
 *  préférable à l'échec silencieux d'une révocation (fail-open). La
 *  liste se résorbe seule dès que les entrées expirent. */
function estSaturation(): boolean {
  return revocations.size >= PLAFOND_REVOCATIONS;
}

/** Contrôle structurel du payload APRÈS la signature (fail-closed) :
 *  le JSON signé est ensuite consommé par les routes (`scopes` passé à
 *  `includes`, `expiresAt` comparé à l'horloge) — un type inattendu
 *  provoquerait un TypeError en amont (500 au lieu de 401) ou, pire,
 *  une expiration non finie : `NaN < Date.now()` vaut faux, le jeton
 *  serait alors réputé valide indéfiniment. Tout payload non conforme
 *  est refusé : null → jeton invalide → 401 côté API publique. */
function validerPayload(brut: unknown): JetonApiPublique | null {
  if (typeof brut !== "object" || brut === null || Array.isArray(brut)) {
    return null;
  }
  const champ = brut as {
    jti?: unknown;
    clientId?: unknown;
    scopes?: unknown;
    expiresAt?: unknown;
  };
  if (typeof champ.clientId !== "string" || champ.clientId === "") {
    return null;
  }
  if (!Array.isArray(champ.scopes)) return null;
  if (!champ.scopes.every((element) => typeof element === "string")) {
    return null;
  }
  if (
    typeof champ.expiresAt !== "number" ||
    !Number.isFinite(champ.expiresAt)
  ) {
    return null;
  }
  if (
    champ.jti !== undefined &&
    (typeof champ.jti !== "string" || champ.jti === "")
  ) {
    return null;
  }
  return {
    jti: champ.jti as string | undefined,
    clientId: champ.clientId,
    scopes: champ.scopes as string[],
    expiresAt: champ.expiresAt,
  };
}

/** Révoque immédiatement un jeton déjà émis : son `jti` est inscrit dans
 *  la liste et toute vérification ultérieure le rejettera jusqu'à `exp`.
 *
 *  Deux formes d'entrée, pour qu'une route puisse alimenter la liste
 *  sans étape intermédiaire :
 *  - le payload déjà vérifié (sortie de `verifierJetonApiPublique`) ;
 *  - la forme brute du jeton (ex. en-tête `Bearer` reçu) : le jeton est
 *    alors vérifié (signature Ed25519 + expiration + forme) avant
 *    insertion, qu'une chaîne forgée ne puisse pas faire grossir la
 *    liste.
 *
 *  Renvoie false si le jeton est invalide, déjà expiré, sans `jti`
 *  (jeton ancien, non révocable individuellement) ou si la liste est
 *  saturée : l'échec est alors explicite et signalement par la valeur de
 *  retour — jamais une révocation silencieusement perdue. Idempotent :
 *  révoquer deux fois le même jeton valide renvoie true. */
export function revoquerJetonApiPublique(
  cible: JetonApiPublique | string,
): boolean {
  const payload =
    typeof cible === "string"
      ? verifierJetonApiPubliqueBrut(cible)
      : validerPayload(cible);
  if (!payload) return false;
  if (!payload.jti) return false;
  if (payload.expiresAt <= Date.now()) return false;
  nettoyerRevocations();
  if (estSaturation()) return false;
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
  // TTL borné (T-023) : jamais de jeton au-delà de DUREE_JETON_MS et
  // jamais d'expiration non finie — NaN/Infinity donnerait un jeton
  // valide indéfiniment, qu'aucune révocation (entrée purgée à `exp`)
  // ne pourrait rattraper. Une durée négative reste acceptée : elle
  // produit un jeton déjà mort, refusé à la vérification.
  const duree = Number.isFinite(dureeMs)
    ? Math.min(dureeMs, DUREE_JETON_MS)
    : DUREE_JETON_MS;

  // La liste de révocation est consultée à l'émission comme à la
  // vérification : purge des entrées mortes, puis contrôle défensif —
  // un `jti` déjà révoqué ne sera jamais réémis (collision d'UUID
  // quasi impossible, cohérence du mécanisme).
  nettoyerRevocations();
  let jti = randomUUID();
  while (revocations.has(jti)) jti = randomUUID();

  const payload: JetonApiPublique = {
    jti,
    clientId,
    scopes,
    expiresAt: Date.now() + duree,
  };
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = signerEd25519(
    null,
    Buffer.from(data),
    clePrivee(),
  ).toString("base64url");
  return { jeton: `${data}.${signature}`, expiresAt: payload.expiresAt };
}

/** Vérifie la forme, la signature et l'expiration d'un jeton SANS
 *  consulter la liste de révocation : sert de base à
 *  `verifierJetonApiPublique` et à `revoquerJetonApiPublique` (qui doit
 *  pouvoir révoquer de façon idempotente un jeton déjà inscrit). */
function verifierJetonApiPubliqueBrut(
  jeton: string,
): JetonApiPublique | null {
  if (typeof jeton !== "string" || jeton === "") return null;

  // Chaîne strictement à deux segments (même règle que
  // verifierJetonSessionBrute dans src/lib/auth.ts) : "data.sig.suffixe"
  // doit être refusé plutôt que tronqué silencieusement en data + sig.
  const segments = jeton.split(".");
  if (segments.length !== 2) return null;
  const [data, signature] = segments;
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

  let brut: unknown;
  try {
    brut = JSON.parse(Buffer.from(data, "base64url").toString());
  } catch {
    return null;
  }

  const payload = validerPayload(brut);
  if (!payload) return null;
  if (payload.expiresAt < Date.now()) return null;
  return payload;
}

export function verifierJetonApiPublique(
  jeton: string,
): JetonApiPublique | null {
  const payload = verifierJetonApiPubliqueBrut(jeton);
  if (!payload) return null;

  // Liste de révocation (T-023) : un jeton dont le jti est inscrit est
  // rejeté immédiatement, même si la signature et l'expiration sont
  // toujours bonnes ; la liste est purgée et le mode saturé (coupure
  // globale) est appliqué avant tout retour de payload. Comportement
  // documenté pour un jti absent (jetons émis avant déploiement, ou
  // falsifiés — la signature protège) : le jeton reste accepté, il
  // expire au plus tard 1 h après son émission et n'est pas révocable
  // individuellement ; le rejeter casserait sans préavis les jetons en
  // circulation lors de la mise en production.
  nettoyerRevocations();
  if (estSaturation()) return null;
  if (payload.jti && revocations.has(payload.jti)) return null;

  return payload;
}
