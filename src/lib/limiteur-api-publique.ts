import { type NextRequest, NextResponse } from "next/server";

// Limiteur de débit DÉDIÉ à l'API publique (`/api/public/*`) — T-048e
// (P1-C12/C14/C15/C17 : 0 limiteur, 0 x429, jeton Ed25519 non borné,
// POST d'écriture sans compteur).
//
// INDÉPENDANT de `src/lib/limiteur.ts` (lock T-024) : ne pas y importer
// ce module, ne pas le modifier. Même modèle de compteur (fenêtre
// glissante en mémoire, perdu au redémarrage, non partagé entre
// instances derrière un répartiteur), mais périmètre, seuils et clés
// distincts, et **plafond de mémoire** (nombre de clés borné + purge des
// fenêtres mortes) que limiteur.ts n'a pas.
//
// AUCUNE journalisation : la clé intègre l'IP cliente et ne doit jamais
// atterrir dans un log — aucun `console.*` dans ce module, et les
// réponses 429 ne renvoient jamais la clé.

/** Seuil d'une fenêtre glissante : `maxRequetes` requêtes acceptées par
 *  `fenetreMs` millisecondes, par clé (IP ou clientId). */
export type ConfigDebit = {
  maxRequetes: number;
  fenetreMs: number;
};

/** GET (lecture) : généreux pour les intégrations légitimes, mais borde
 *  le bourrage de clés et les scans. */
export const DEFAUT_LECTURE: ConfigDebit = {
  maxRequetes: 120,
  fenetreMs: 60_000,
};
/** POST (écriture) : plus strict, ce sont les routes qui coûtent une
 *  insertion DB + un webhook. */
export const DEFAUT_ECRITURE: ConfigDebit = {
  maxRequetes: 30,
  fenetreMs: 60_000,
};

/** Longueur max de l'en-tête `Authorization` (P1-C15) : borne la donnée
 *  entrante avant toute vérification Ed25519, quel que soit le chemin. */
export const TAILLE_JETON_MAX = 4096;
/** Taille max du corps JSON accepté (avant parse) : 64 Ko, très au-dessus
 *  des schémas de validation (5 000 caractères au maximum). */
export const TAILLE_CORPS_MAX = 64 * 1024;
/** Plafond de clés suivies : mémoire bornée (≈ 10 000 × 120 horodatages
 *  au maximum, purge des fenêtres mortes avant éviction). */
export const MAX_CLES_DEBIT = 10_000;

type Entree = { horodatages: number[]; fenetreMs: number };

const compteurs = new Map<string, Entree>();

/** Purge les horodatages hors fenêtre et les clés devenues vides. */
function nettoyer(maintenant: number): void {
  for (const [cle, entree] of compteurs) {
    while (
      entree.horodatages.length > 0 &&
      maintenant - entree.horodatages[0] >= entree.fenetreMs
    ) {
      entree.horodatages.shift();
    }
    if (entree.horodatages.length === 0) compteurs.delete(cle);
  }
}

/** Consomme une unité de débit sur `cle` (fenêtre glissante).
 *  Renvoie false si la fenêtre est déjà pleine (l'horodatage n'est pas
 *  ajouté : la fenêtre reste bloquée jusqu'à expiration). */
export function consommer(
  cle: string,
  config: ConfigDebit = DEFAUT_LECTURE,
  maintenant: number = Date.now(),
): boolean {
  let entree = compteurs.get(cle);
  if (entree) {
    // Réinsérer en fin de map = ordre d'accès approximatif : l'éviction
    // au plafond retire d'abord les clés les moins récemment vues.
    compteurs.delete(cle);
  } else {
    if (compteurs.size >= MAX_CLES_DEBIT) {
      nettoyer(maintenant);
      while (compteurs.size >= MAX_CLES_DEBIT) {
        const plusAncien = compteurs.keys().next().value;
        if (plusAncien === undefined || plusAncien === cle) break;
        compteurs.delete(plusAncien);
      }
    }
    entree = { horodatages: [], fenetreMs: config.fenetreMs };
  }
  compteurs.set(cle, entree);

  while (
    entree.horodatages.length > 0 &&
    maintenant - entree.horodatages[0] >= entree.fenetreMs
  ) {
    entree.horodatages.shift();
  }
  if (entree.horodatages.length >= config.maxRequetes) return false;
  entree.horodatages.push(maintenant);
  return true;
}

/** Nombre de clés suivies (tests / diagnostic). */
export function nombreClesDebit(): number {
  return compteurs.size;
}

/** Vide tous les compteurs (tests uniquement). */
export function reinitialiserDebit(): void {
  compteurs.clear();
}

/** IP cliente pour la clé du limiteur (même logique que
 *  `src/app/api/auth/login/route.ts` et `src/lib/audit.ts`) :
 *  `x-forwarded-for` peut contenir une liste "client, proxy1, ...", on ne
 *  garde que la première valeur, puis repli sur `x-real-ip`, puis sur une
 *  valeur neutre pour ne jamais bloquer faute d'IP identifiable. */
function ipCliente(request: NextRequest): string {
  const xForwardedFor = request.headers.get("x-forwarded-for");
  if (xForwardedFor) {
    const premiere = xForwardedFor.split(",")[0]?.trim();
    if (premiere) return premiere;
  }
  return request.headers.get("x-real-ip")?.trim() || "inconnue";
}

/** clientId extrait du jeton Bearer SANS vérification de signature
 *  (simple décodage du segment de données, déjà borné par
 *  `TAILLE_JETON_MAX`) : c'est une clé de second niveau, la défense
 *  principale reste la clé IP (un clientId forgé ne donne qu'un compteur
 *  supplémentaire, pas un contournement du plafond par IP). Renvoie null
 *  si absent ou malformé. */
function clientIdDeRequete(request: NextRequest): string | null {
  const entete = request.headers.get("authorization");
  if (!entete?.startsWith("Bearer ")) return null;
  const jeton = entete.slice("Bearer ".length);
  if (jeton.length > TAILLE_JETON_MAX) return null;
  const donnees = jeton.split(".")[0];
  if (!donnees) return null;
  try {
    const payload = JSON.parse(
      Buffer.from(donnees, "base64url").toString("utf8"),
    ) as { clientId?: unknown };
    if (
      typeof payload.clientId === "string" &&
      payload.clientId.length > 0 &&
      payload.clientId.length <= 100
    ) {
      return payload.clientId;
    }
  } catch {
    // Jeton malformé : pas de clé clientId, la clé IP suffit.
  }
  return null;
}

/** Contrôle de débit d'une route de l'API publique. À appeler en PREMIÈRE
 *  ligne du handler, avant toute vérification de jeton Ed25519 (protège
 *  la vérification elle-même du brute-force) et avant tout parse de corps.
 *
 *  - En-tête `Authorization` plus long que `TAILLE_JETON_MAX` → 431
 *    (borne l'entrée Ed25519, P1-C15).
 *  - Fenêtre pleine (IP ou clientId) → 429 `{ error }` avec `retry-after`.
 *  - `cle` identifie la route et la sensibilité, ex.
 *    `"public:billets:ecriture"` : les clés de routes différentes sont
 *    indépendantes.
 */
export function verifierDebit(
  request: NextRequest,
  cle: string,
  config: ConfigDebit = DEFAUT_LECTURE,
): NextResponse | null {
  const entete = request.headers.get("authorization");
  if (entete && entete.length > TAILLE_JETON_MAX) {
    return NextResponse.json(
      { error: "En-tête Authorization trop long" },
      { status: 431 },
    );
  }

  const maintenant = Date.now();
  const okIp = consommer(`${cle}|ip:${ipCliente(request)}`, config, maintenant);
  const clientId = clientIdDeRequete(request);
  const okClient =
    clientId === null
      ? true
      : consommer(`${cle}|client:${clientId}`, config, maintenant);

  if (okIp && okClient) return null;
  return NextResponse.json(
    { error: "Trop de requêtes, réessayez plus tard" },
    {
      status: 429,
      headers: { "retry-after": String(Math.ceil(config.fenetreMs / 1000)) },
    },
  );
}

/** Variante RFC 7807 (problem+json) de `verifierDebit`, pour les routes
 *  `/api/public/v1/*` (même format que `reponseProbleme` de
 *  `src/lib/api-publique-v1.ts`). Renvoie null si la requête passe ;
 *  sinon convertit la réponse 429 `{ error }` de `verifierDebit` en
 *  problem+json en conservant l'en-tête `retry-after`. Les autres refus
 *  de `verifierDebit` (431 Authorization trop long) sont renvoyés
 *  inchangés : ils ne relèvent pas du débit. */
export function verifierDebitProbleme(
  request: NextRequest,
  cle: string,
  config: ConfigDebit = DEFAUT_LECTURE,
): NextResponse | null {
  const refus = verifierDebit(request, cle, config);
  if (refus === null || refus.status !== 429) return refus;

  const retryAfter = refus.headers.get("retry-after");
  const reponse = NextResponse.json(
    {
      type: "about:blank",
      title: "Trop de requêtes",
      status: 429,
      detail: "Quota de requêtes dépassé, réessayez plus tard.",
    },
    { status: 429 },
  );
  // NextResponse.json force application/json : on impose le type RFC 7807.
  reponse.headers.set("content-type", "application/problem+json");
  // En-tête d'origine en minuscules ("retry-after", lecture insensible à la casse).
  if (retryAfter !== null) reponse.headers.set("retry-after", retryAfter);
  return reponse;
}

/** Lecture d'un corps JSON avec taille bornée AVANT parse (P1-C15/ReDoS) :
 *  - `content-length` annoncé > max → 413 sans lire le corps ;
 *  - corps chunked (sans `content-length`) lu par tronçons et interrompu
 *    dès le dépassement (annulation du flux) → 413 ;
 *  - JSON invalide → 400.
 *  Le format d'erreur `{ error }` / problem+json est choisi par la route
 *  à partir de `statut` + `message`. */
export type LectureCorps =
  | { ok: true; corps: unknown }
  | { ok: false; statut: 400 | 413; message: string };

function concatener(morceaux: Uint8Array[], total: number): Uint8Array {
  const resultat = new Uint8Array(total);
  let offset = 0;
  for (const morceau of morceaux) {
    resultat.set(morceau, offset);
    offset += morceau.byteLength;
  }
  return resultat;
}

async function lireTexteBorne(
  request: NextRequest,
  maxOctets: number,
): Promise<string | null> {
  const annonce = request.headers.get("content-length");
  if (annonce !== null) {
    const annoncee = Number.parseInt(annonce, 10);
    if (!Number.isNaN(annoncee) && annoncee > maxOctets) return null;
  }
  const corps = request.body;
  if (!corps) return "";
  const lecteur = corps.getReader();
  const morceaux: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await lecteur.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxOctets) {
      try {
        await lecteur.cancel();
      } catch {
        // Flux déjà clos : rien à annuler.
      }
      return null;
    }
    morceaux.push(value);
  }
  return new TextDecoder().decode(concatener(morceaux, total));
}

export async function lireCorpsJson(
  request: NextRequest,
  maxOctets: number = TAILLE_CORPS_MAX,
): Promise<LectureCorps> {
  const texte = await lireTexteBorne(request, maxOctets);
  if (texte === null) {
    return { ok: false, statut: 413, message: "Corps trop volumineux" };
  }
  try {
    return { ok: true, corps: JSON.parse(texte) };
  } catch {
    return { ok: false, statut: 400, message: "Corps JSON invalide" };
  }
}
