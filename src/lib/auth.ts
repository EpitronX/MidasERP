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

export function creerJetonSession(userId: string, role: string): string {
  const payload: Session = {
    userId,
    role,
    expiresAt: Date.now() + SESSION_DUREE_MS,
  };
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", secret()).update(data).digest("base64url");
  return `${data}.${signature}`;
}

export function verifierJetonSession(jeton: string): Session | null {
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

  const payload = JSON.parse(
    Buffer.from(data, "base64url").toString(),
  ) as Session;

  if (payload.expiresAt < Date.now()) return null;

  return payload;
}
