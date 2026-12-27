// Protocole V1 (preuve de travail par hachage avec clé HMAC) : le plus
// simple à exploiter côté serveur, et celui que <altcha-widget> (import
// "altcha" dans reservation-form.tsx) utilise par défaut sans configuration.
import { createChallenge, verifySolution } from "altcha-lib/v1";

// Widget ALTCHA (open-source, sans mesure d'audience ni empreinte du
// visiteur, cf. demande) sur le formulaire public de réservation de
// billets : preuve de travail résolue par le navigateur, invisible pour
// un visiteur humain, coûteuse à automatiser en masse pour un robot.
function cle(): string {
  const valeur = process.env.ALTCHA_HMAC_KEY;
  if (!valeur) {
    throw new Error("ALTCHA_HMAC_KEY n'est pas défini");
  }
  return valeur;
}

export async function creerDefiAltcha() {
  return createChallenge({
    hmacKey: cle(),
    maxNumber: 100000,
    expires: new Date(Date.now() + 10 * 60 * 1000),
  });
}

export async function verifierSolutionAltcha(payload: unknown): Promise<boolean> {
  if (typeof payload !== "string" || payload.length === 0) {
    return false;
  }
  try {
    return await verifySolution(payload, cle());
  } catch {
    return false;
  }
}
