// Vérifie l'authenticité d'un webhook Universign via l'en-tête
// x-jws-signature (JWS à contenu détaché, RFC 7515, algorithme PS256).
// Sans cette vérification, n'importe qui connaissant l'URL du webhook
// pourrait simuler une signature de contrat. Non testé contre un vrai
// webhook Universign (aucun compte fourni pendant le développement) :
// à vérifier dès la première livraison réelle.

import {
  constants,
  createPublicKey,
  type JsonWebKey,
  verify as verifierSignatureCrypto,
} from "node:crypto";
import { z } from "zod";
import { estSentinelleEnv } from "@/lib/env";

interface JwkRsa extends JsonWebKey {
  kid?: string;
}

// Délai maximal (en millisecondes) de récupération du JWKS. L'appel part
// AVANT toute vérification de signature, sur un chemin public appelé par un
// anonyme (en-tête x-jws-signature forgé mais syntaxiquement valide) : sans
// bornure, la connexion sortante reste tenue jusqu'aux timeouts par défaut
// d'undici (plusieurs minutes) et un kid choisi par l'attaquant permet
// d'ouvrir autant de sockets sortantes qu'il le souhaite. 3 s, dans la
// moyenne des autres appels sortants du repo (3 000 à 10 000 ms).
const DELAI_JWKS_MS = 3000;

// Borne de taille (en octets) du document JWKS accepté : protège la mémoire
// d'une réponse anormalement grosse (erreur ou compromission du prestataire)
// avant de la parser.
const TAILLE_MAX_JWKS_OCTETS = 64 * 1024;

// En-tête JWS attendu (RFC 7515) : algorithme épinglé à PS256, kid requis.
// Validé par zod (convention du repo) avant tout appel réseau — un en-tête
// d'une autre forme est rejeté sans déclencher la moindre requête sortante.
const enteteJwsSchema = z.object({
  alg: z.literal("PS256"),
  kid: z.string().min(1),
});

// Toutes les erreurs levées ici sont des messages génériques construits
// côté serveur : jamais le corps de réponse, l'URL ni le détail technique
// du prestataire ne sont rétropropagés à l'appelant (la route les convertit
// en 400/502 sans message d'erreur d'origine).
function universignBase(): string {
  const valeur = process.env.UNIVERSIGN_API_URL;
  const base = typeof valeur === "string" && valeur.trim() !== "" && !estSentinelleEnv(valeur) ? valeur.trim() : "https://api.universign.com/v1";
  return base;
}

// Cache différé du JWKS (P1-C13) : le document n'est récupéré qu'au
// premier appel (ou après expiration) puis réutilisé en mémoire. Sans ce
// cache, chaque POST anonyme avec un kid choisi par l'attaquant déclenche
// une requête sortante vers Universign — l'amplification reste possible
// même avec le timeout borné. 5 minutes : suffisant pour tuer l'amplification,
// assez court pour absorber une rotation de clé (les re-livraisons
// Universign réessaient au-delà). Une rotation en plein TTL échoue donc
// temporairement en 400 — échec fermé, sans faux positif de signature.
const DUREE_CACHE_JWKS_MS = 5 * 60 * 1000;

let cacheJwks: { keys: JwkRsa[]; expireLe: number } | null = null;

// Réinitialisation du cache — réservé aux tests (un même kid désigne des
// clés différentes d'un cas de test à l'autre) et au redémarrage.
export function reinitialiserCacheJwks(): void {
  cacheJwks = null;
}

function clePubliqueDepuisJwk(jwk: JwkRsa): ReturnType<typeof createPublicKey> {
  return createPublicKey({ key: jwk, format: "jwk" });
}

async function obtenirClePublique(
  kid: string,
): Promise<ReturnType<typeof createPublicKey>> {
  // Cache encore valide : aucune requête sortante, y compris pour un kid
  // inconnu (refus immédiat, sans re-fetch systématique).
  if (cacheJwks && cacheJwks.expireLe > Date.now()) {
    const jwkCache = cacheJwks.keys.find((cle) => cle.kid === kid);
    if (!jwkCache) throw new Error(`Clé JWKS introuvable pour kid=${kid}`);
    return clePubliqueDepuisJwk(jwkCache);
  }

  let reponse: Response;
  try {
    reponse = await fetch(`${universignBase()}/webhooks/jwks.json`, {
      signal: AbortSignal.timeout(DELAI_JWKS_MS),
      headers: { accept: "application/json" },
    });
  } catch {
    // Timeout (AbortError), coupure réseau, DNS : repli sûr sans fuite —
    // ni l'URL, ni l'erreur d'origine ne quittent ce bloc.
    throw new Error(
      "Récupération des clés JWKS Universign impossible (délai dépassé ou réseau)",
    );
  }
  if (!reponse.ok) {
    // Statut numérique seulement : le corps de réponse du prestataire n'est
    // jamais lu ni propagé.
    throw new Error(
      `Récupération des clés JWKS Universign en échec (statut ${reponse.status})`,
    );
  }

  const longueurDeclaree = reponse.headers.get("content-length");
  if (longueurDeclaree && Number(longueurDeclaree) > TAILLE_MAX_JWKS_OCTETS) {
    throw new Error("Document JWKS Universign trop volumineux");
  }
  const texte = await reponse.text();
  if (Buffer.byteLength(texte, "utf8") > TAILLE_MAX_JWKS_OCTETS) {
    throw new Error("Document JWKS Universign trop volumineux");
  }

  let keys: JwkRsa[];
  try {
    const donnees = JSON.parse(texte) as { keys?: unknown };
    if (!Array.isArray(donnees.keys)) throw new Error("format");
    keys = donnees.keys as JwkRsa[];
  } catch {
    throw new Error("Document JWKS Universign invalide");
  }
  // Mise en cache même si le kid demandé est absent : la prochaine
  // vérification (connue ou inconnue) se fera sans nouvelle requête.
  cacheJwks = { keys, expireLe: Date.now() + DUREE_CACHE_JWKS_MS };
  const jwk = keys.find((cle) => cle.kid === kid);
  if (!jwk) {
    throw new Error(`Clé JWKS introuvable pour kid=${kid}`);
  }
  return clePubliqueDepuisJwk(jwk);
}

// corpsBrut doit être le corps de la requête tel que reçu (chaîne, avant
// tout JSON.parse), car la signature porte sur les octets exacts envoyés
// par Universign.
export async function verifierWebhookUniversign(
  corpsBrut: string,
  enteteJws: string | null,
): Promise<boolean> {
  if (!enteteJws) return false;

  // RFC 7515 §7.2.2 : forme détachée "entête..signature" (charge utile
  // vide entre les deux points) ; on tolère aussi "entête.signature".
  const parties = enteteJws.split(".");
  const enteteEncodee = parties[0];
  const signatureEncodee = parties[parties.length - 1];
  if (!enteteEncodee || !signatureEncodee || parties.length < 2) return false;

  // En-tête décodé puis validé par zod : un objet d'une autre forme
  // (alg absent/autre que PS256, kid vide ou non chaîne) est rejeté ici,
  // avant tout appel réseau.
  let brut: unknown;
  try {
    brut = JSON.parse(Buffer.from(enteteEncodee, "base64url").toString("utf8"));
  } catch {
    return false;
  }
  const entete = enteteJwsSchema.safeParse(brut);
  if (!entete.success) return false;

  const clePublique = await obtenirClePublique(entete.data.kid);
  const donneesSignees = Buffer.from(
    `${enteteEncodee}.${Buffer.from(corpsBrut, "utf8").toString("base64url")}`,
  );

  try {
    return verifierSignatureCrypto(
      "sha256",
      donneesSignees,
      {
        key: clePublique,
        padding: constants.RSA_PKCS1_PSS_PADDING,
        saltLength: 32,
      },
      Buffer.from(signatureEncodee, "base64url"),
    );
  } catch {
    return false;
  }
}
