// Vérifie l'authenticité d'un webhook Universign via l'en-tête
// x-jws-signature (JWS à contenu détaché, RFC 7515, algorithme PS256).
// Sans cette vérification, n'importe qui connaissant l'URL du webhook
// pourrait simuler une signature de contrat. Non testé contre un vrai
// webhook Universign (aucun compte fourni pendant le développement) :
// à vérifier dès la première livraison réelle.

import {
  createPublicKey,
  verify as verifierSignatureCrypto,
  constants,
  type JsonWebKey,
} from "node:crypto";

interface JwkRsa extends JsonWebKey {
  kid?: string;
}

function universignBase(): string {
  return process.env.UNIVERSIGN_API_URL || "https://api.universign.com/v1";
}

async function obtenirClePublique(kid: string): Promise<ReturnType<typeof createPublicKey>> {
  const reponse = await fetch(`${universignBase()}/webhooks/jwks.json`);
  if (!reponse.ok) {
    throw new Error(`Impossible de récupérer les clés JWKS Universign (${reponse.status})`);
  }
  const { keys } = (await reponse.json()) as { keys: JwkRsa[] };
  const jwk = keys.find((cle) => cle.kid === kid);
  if (!jwk) {
    throw new Error(`Clé JWKS introuvable pour kid=${kid}`);
  }
  return createPublicKey({ key: jwk, format: "jwk" });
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

  let entete: { alg?: string; kid?: string };
  try {
    entete = JSON.parse(Buffer.from(enteteEncodee, "base64url").toString("utf8"));
  } catch {
    return false;
  }

  if (entete.alg !== "PS256" || !entete.kid) return false;

  const clePublique = await obtenirClePublique(entete.kid);
  const donneesSignees = Buffer.from(
    `${enteteEncodee}.${Buffer.from(corpsBrut, "utf8").toString("base64url")}`,
  );

  try {
    return verifierSignatureCrypto(
      "sha256",
      donneesSignees,
      { key: clePublique, padding: constants.RSA_PKCS1_PSS_PADDING, saltLength: 32 },
      Buffer.from(signatureEncodee, "base64url"),
    );
  } catch {
    return false;
  }
}
