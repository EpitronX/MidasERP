import {
  createHash,
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "crypto";

const SESSION_DUREE_MS = 1000 * 60 * 60 * 12; // 12 heures

// Rôles admis dans un jeton de session (T-007, P3-3) : union des rôles
// métier (`roleEnum`, src/db/schema-metier.ts) et des rôles de la communauté
// du registre central (`RoleCommunaute`, src/lib/communaute-auth.ts), qui
// passent par les mêmes fonctions `creerJetonSession`/`verifierJetonSession`.
// Fail-closed : un rôle absent de cette liste invalide le jeton à la lecture.
const ROLES_SESSION = [
  "administrateur",
  "gestionnaire",
  "mc",
  "artiste",
  "pilotage",
  "editeur",
  "contributeur",
  "moderateur",
] as const;

export type RoleSession = (typeof ROLES_SESSION)[number];

const ROLES_SESSION_SET: ReadonlySet<string> = new Set<string>(ROLES_SESSION);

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

export function verifierMotDePasse(
  motDePasse: string,
  stocke: string,
): boolean {
  // Stockage attendu : "sel:hash". Un stockage malformé (colonnes vides,
  // valeur absente au runtime, chaîne sans ":") doit être refusé proprement
  // (T-007, P3-2) au lieu de lever une TypeError → 500 sur la connexion.
  if (typeof stocke !== "string") return false;
  const parties = stocke.split(":");
  if (parties.length !== 2) return false;
  const [sel, hash] = parties;
  if (!sel || !hash) return false;
  const hashCalcule = scryptSync(motDePasse, sel, 64);
  const hashAttendu = Buffer.from(hash, "hex");
  return (
    hashCalcule.length === hashAttendu.length &&
    timingSafeEqual(hashCalcule, hashAttendu)
  );
}

type SessionStricte = {
  userId: string;
  role: RoleSession;
  expiresAt: number;
};

// Vue publique : `role` reste `string` pour ne pas casser le typecheck des
// mocks de session hors périmètre (3 fichiers de test appartenant à d'autres
// tâches, non stagers ici) ; l'appartenance à l'union ROLES_SESSION est
// garantie à la lecture par `lirePayloadSession` (fail-closed, T-007 P3-3).
type Session = {
  userId: string;
  role: string;
  expiresAt: number;
};

export function creerJetonSession(userId: string, role: RoleSession): string {
  const payload: SessionStricte = {
    userId,
    role,
    expiresAt: Date.now() + SESSION_DUREE_MS,
  };
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", secret())
    .update(data)
    .digest("base64url");
  return `${data}.${signature}`;
}

/**
 * Décode et valide le payload d'un jeton de session (T-007, P3-1/P3-3).
 * Renvoie `null` sur tout écart : JSON cassé, forme inattendue, `userId`
 * absent, rôle hors liste, `expiresAt` manquant ou non numérique (un
 * `expiresAt` absent rendrait le jeton non expirable → rejet fail-closed).
 */
function lirePayloadSession(data: string): SessionStricte | null {
  let brut: unknown;
  try {
    brut = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (typeof brut !== "object" || brut === null) return null;
  const champ = brut as {
    userId?: unknown;
    role?: unknown;
    expiresAt?: unknown;
  };
  if (typeof champ.userId !== "string" || champ.userId === "") return null;
  if (typeof champ.role !== "string" || !ROLES_SESSION_SET.has(champ.role)) {
    return null;
  }
  if (
    typeof champ.expiresAt !== "number" ||
    !Number.isFinite(champ.expiresAt)
  ) {
    return null;
  }
  return {
    userId: champ.userId,
    role: champ.role as RoleSession,
    expiresAt: champ.expiresAt,
  };
}

/**
 * Vérifie signature, payload et expiration d'un jeton, sans tenir compte de
 * la liste de révocation (utilisé par `revoquerSession`, qui doit pouvoir
 * révoquer un jeton déjà révoqué de façon idempotente).
 */
function verifierJetonSessionBrute(jeton: string): SessionStricte | null {
  // Chaîne strictement à deux segments (T-007, P2-3) : "data.sig.suffixe"
  // doit être refusé, sinon une égalité stricte / une liste noire indexée
  // sur la chaîne complète du jeton serait contournable par un suffixe.
  const segments = jeton.split(".");
  if (segments.length !== 2) return null;
  const [data, signature] = segments;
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

  const session = lirePayloadSession(data);
  if (!session) return null;

  if (session.expiresAt < Date.now()) return null;

  return session;
}

export function verifierJetonSession(jeton: string): Session | null {
  const session = verifierJetonSessionBrute(jeton);
  if (!session) return null;
  // Révocation (T-007, P2-1) : un jeton déconnecté est refusé même s'il est
  // encore correctement signé et non expiré.
  if (revocationsSessions.has(empreinteJeton(jeton))) return null;
  return session;
}

// --- Révocation de session (T-007, P2-1) ---------------------------------
// Liste de révocation en mémoire : la signature HMAC reste stateless, mais
// un jeton dont la déconnexion a été demandée est refusé à la lecture
// jusqu'à son expiration (12 h max). Volatil par processus — aucune table ni
// migration ici (hors périmètre T-007) : en multi-instance, la révocation
// n'est effective que sur l'instance qui l'a reçue (même limite assumée par
// la liste T-023 de src/lib/jeton-api-publique.ts).
const revocationsSessions = new Map<string, number>(); // empreinte → expiration
const PLAFOND_REVOCATIONS = 1000;

function empreinteJeton(jeton: string): string {
  // Empreinte SHA-256 plutôt que le jeton en clair en mémoire.
  return createHash("sha256").update(jeton).digest("hex");
}

function purgerRevocations(maintenant: number): void {
  for (const [empreinte, expiration] of revocationsSessions) {
    if (expiration <= maintenant) revocationsSessions.delete(empreinte);
  }
  // Plafond défensif : en cas d'afflux, on sacrifie les entrées les plus
  // anciennes (elles approchent de toute façon de leur expiration).
  while (revocationsSessions.size > PLAFOND_REVOCATIONS) {
    const plusAncien = revocationsSessions.keys().next().value;
    if (plusAncien === undefined) break;
    revocationsSessions.delete(plusAncien);
  }
}

/**
 * Révoque une session : à appeler côté déconnexion (route logout) avec le
 * jeton reçu, pour que `verifierJetonSession` le refuse ensuite sur ce
 * processus. Renvoie `false` (sans rien inscrire) si le jeton n'est pas un
 * jeton de session valide : une déconnexion forgée ne peut pas faire grossir
 * la liste.
 */
export function revoquerSession(jeton: string): boolean {
  if (typeof jeton !== "string" || jeton === "") return false;
  const session = verifierJetonSessionBrute(jeton);
  if (!session) return false;
  purgerRevocations(Date.now());
  // L'entrée ne vit jamais au-delà de l'expiration du jeton : au-delà, le
  // jeton est déjà mort de toute façon.
  revocationsSessions.set(empreinteJeton(jeton), session.expiresAt);
  return true;
}

/** Diagnostic/tests : nombre de révocations vivantes. */
export function nbRevocationsSessions(): number {
  purgerRevocations(Date.now());
  return revocationsSessions.size;
}

/** Tests : vide la liste de révocation (isolement entre cas). */
export function reinitialiserRevocationsSessions(): void {
  revocationsSessions.clear();
}
