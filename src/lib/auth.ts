import { randomBytes, scryptSync, timingSafeEqual, createHmac } from "crypto";

const SESSION_DUREE_MS = 1000 * 60 * 60 * 12; // 12 heures

function secret() {
  const value = process.env.SESSION_SECRET;
  if (!value) {
    throw new Error("SESSION_SECRET n'est pas défini");
  }
  return value;
}

export function hasherMotDePasse(motDePasse: string): string {
  const sel = randomBytes(16).toString("hex");
  const hash = scryptSync(motDePasse, sel, 64).toString("hex");
  return `${sel}:${hash}`;
}

export function verifierMotDePasse(motDePasse: string, stocke: string): boolean {
  const [sel, hash] = stocke.split(":");
  const hashCalcule = scryptSync(motDePasse, sel, 64);
  const hashAttendu = Buffer.from(hash, "hex");
  return (
    hashCalcule.length === hashAttendu.length &&
    timingSafeEqual(hashCalcule, hashAttendu)
  );
}

type Session = {
  userId: string;
  role: string;
  expiresAt: number;
};

function signer<T extends { expiresAt: number }>(payload: T): string {
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", secret()).update(data).digest("base64url");
  return `${data}.${signature}`;
}

function verifier<T extends { expiresAt: number }>(jeton: string): T | null {
  const [data, signature] = jeton.split(".");
  if (!data || !signature) return null;

  const signatureAttendue = createHmac("sha256", secret())
    .update(data)
    .digest();
  const signatureRecue = Buffer.from(signature, "base64url");

  if (
    signatureRecue.length !== signatureAttendue.length ||
    !timingSafeEqual(signatureRecue, signatureAttendue)
  ) {
    return null;
  }

  const payload = JSON.parse(Buffer.from(data, "base64url").toString()) as T;
  if (payload.expiresAt < Date.now()) return null;

  return payload;
}

export function creerJetonSession(userId: string, role: string): string {
  return signer<Session>({
    userId,
    role,
    expiresAt: Date.now() + SESSION_DUREE_MS,
  });
}

export function verifierJetonSession(jeton: string): Session | null {
  return verifier<Session>(jeton);
}

// Usurpation temporaire de session (choix D5 du 27/12/2026) : jeton séparé
// du cookie "session" de l'administrateur, qui reste valide en parallèle
// (mettre fin à l'usurpation n'exige donc pas de se reconnecter). Limité à
// 30 minutes, non renouvelable par l'usage.
const IMPERSONATION_DUREE_MS = 1000 * 60 * 30;

export type Impersonation = {
  impersonationId: string;
  administrateurId: string;
  utilisateurCibleId: string;
  role: string;
  expiresAt: number;
};

export function creerJetonImpersonation(
  params: Omit<Impersonation, "expiresAt">,
): string {
  return signer<Impersonation>({
    ...params,
    expiresAt: Date.now() + IMPERSONATION_DUREE_MS,
  });
}

export function verifierJetonImpersonation(jeton: string): Impersonation | null {
  return verifier<Impersonation>(jeton);
}
