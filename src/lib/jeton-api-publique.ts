import {
  createPrivateKey,
  createPublicKey,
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
  clientId: string;
  scopes: string[];
  expiresAt: number;
};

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
    clientId,
    scopes,
    expiresAt: Date.now() + dureeMs,
  };
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = signerEd25519(null, Buffer.from(data), clePrivee()).toString(
    "base64url",
  );
  return { jeton: `${data}.${signature}`, expiresAt: payload.expiresAt };
}

export function verifierJetonApiPublique(jeton: string): JetonApiPublique | null {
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
    payload = JSON.parse(Buffer.from(data, "base64url").toString()) as JetonApiPublique;
  } catch {
    return null;
  }

  if (payload.expiresAt < Date.now()) return null;

  return payload;
}
