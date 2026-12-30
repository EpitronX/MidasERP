import { db } from "@/db";
import { erreursApplication } from "@/db/schema-metier";
import { verifierJetonSession } from "@/lib/auth";

type TypeErreur = "serveur" | "client";

const LONGUEUR_MAX_MESSAGE = 2000;
const LONGUEUR_MAX_PILE = 10000;
const LONGUEUR_MAX_ROUTE = 500;

// Résultat d'une sérialisation d'erreur destinée à une réponse (JSON) ou à
// un journal : en production, seul le message (nettoyé des secrets) est
// conservé — jamais la pile d'appel.
export type ErreurSerialisee = {
  error: string;
  pile?: string;
};

// Motifs conservateurs de masquage : les messages d'erreur transportent
// fréquemment l'URL complète d'une base, un en-tête d'authentification ou un
// corps de requête. On ne doit jamais laisser passer un secret, quel que soit
// l'environnement (le masquage des secrets ne dépend pas de NODE_ENV).
const MOTIFS_SECRETS: ReadonlyArray<[RegExp, string]> = [
  // jeton après "Bearer " (avant la règle clé=valeur, qui ne doit pas
  // avaler le préfixe "Bearer" en laissant le jeton derrière)
  [/\b(bearer\s+)[A-Za-z0-9._~+/=-]{16,}/gi, "$1[masqué]"],
  // clé = valeur (password=…, token: …, "mot de passe": …)
  [
    /(["']?(?:password|passwd|pwd|mot de passe|api[_-]?key|apikey|secret|token|jeton|authorization)["']?\s*[:=]\s*)["']?[^\s"',;&)]+/gi,
    "$1[masqué]",
  ],
  // identifiants dans une URL : scheme://utilisateur:motdepasse@hôte
  [/([a-z][a-z0-9+.-]*:\/\/)([^\s/:@]+):([^\s/@]+)@/gi, "$1$2:[masqué]@"],
  // jeton JWT (trois segments base64url)
  [
    /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
    "[masqué]",
  ],
];

// Point unique de décision sur l'environnement (T-037) : la pile d'appel
// n'est stockée ni exposée qu'en dehors de production. Centralisé ici pour
// que les deux voies (sérialisation et insertion en base) ne puissent jamais
// diverger — l'une masque et pas l'autre serait une fuite. Ne lève jamais.
function environnementProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

// Retire les éléments d'identification d'un texte d'erreur. Ne lève jamais.
export function masquerSecrets(texte: string): string {
  return MOTIFS_SECRETS.reduce(
    (accumulateur, [motif, remplacement]) =>
      accumulateur.replace(motif, remplacement),
    texte,
  );
}

// Sérialise une erreur pour une réponse ou un journal :
// - NODE_ENV=production : jamais de pile d'appel ni de détail interne, seul
//   le message (nettoyé des secrets) est exposé ;
// - développement/test : pile conservée explicitement pour le diagnostic.
// Point unique de décision (T-033, T-037) : toute nouvelle exposition
// d'erreur doit passer par cette fonction.
export function serialiserErreur(erreur: unknown): ErreurSerialisee {
  const brut =
    erreur instanceof Error ? erreur.message : String(erreur ?? "Erreur");
  const error = masquerSecrets(brut);

  if (environnementProduction()) return { error };

  const pile = erreur instanceof Error ? erreur.stack : undefined;
  return pile ? { error, pile } : { error };
}

export function extraireJetonSession(
  enTeteCookie: string | string[] | null | undefined,
): string | null {
  const valeur = Array.isArray(enTeteCookie) ? enTeteCookie[0] : enTeteCookie;
  if (!valeur) return null;

  const paire = valeur
    .split(";")
    .map((partie) => partie.trim())
    .find((partie) => partie.startsWith("session="));

  return paire ? decodeURIComponent(paire.slice("session=".length)) : null;
}

// Insertion partagée par la capture serveur (src/instrumentation.ts) et
// client (POST /api/erreurs). Ne lève jamais : le suivi d'erreurs ne doit
// pas, lui-même, faire planter autre chose.
// La ligne est ensuite exposée par GET /api/erreurs et /erreurs : en
// production on n'y écrit donc ni pile ni secret (T-033), la pile reste
// acquise en développement/test.
export async function enregistrerErreur(parametres: {
  type: TypeErreur;
  message: string;
  pile?: string | null;
  route?: string | null;
  methode?: string | null;
  utilisateurId?: string | null;
}): Promise<void> {
  try {
    const pileAutorisee = !environnementProduction();
    await db.insert(erreursApplication).values({
      type: parametres.type,
      message: masquerSecrets(parametres.message).slice(
        0,
        LONGUEUR_MAX_MESSAGE,
      ),
      pile: pileAutorisee
        ? (parametres.pile?.slice(0, LONGUEUR_MAX_PILE) ?? null)
        : null,
      route: parametres.route?.slice(0, LONGUEUR_MAX_ROUTE) ?? null,
      methode: parametres.methode ?? null,
      utilisateurId: parametres.utilisateurId ?? null,
    });
  } catch (erreurInsertion) {
    console.error(
      "Échec de l'enregistrement d'une erreur applicative :",
      erreurInsertion,
    );
  }
}

// Appelé par src/instrumentation.ts (onRequestError) pour toute erreur
// serveur non interceptée. La session est déduite du cookie transmis par
// Next (jamais d'un corps de requête), pour relier l'erreur à son
// utilisateur sans faire confiance à une valeur fournie par l'appelant.
export async function enregistrerErreurServeur(
  erreur: unknown,
  requete: {
    path?: string;
    method?: string;
    headers?: Record<string, string | string[] | undefined>;
  },
): Promise<void> {
  const jeton = extraireJetonSession(requete.headers?.["cookie"]);
  const session = jeton ? verifierJetonSession(jeton) : null;

  // Sérialisation unique : en production, ni pile ni secret ne quittent le
  // serveur (T-033) ; en développement/test, la pile est conservée.
  const serialise = serialiserErreur(erreur);

  await enregistrerErreur({
    type: "serveur",
    message: serialise.error,
    pile: serialise.pile ?? null,
    route: requete.path ?? null,
    methode: requete.method ?? null,
    utilisateurId: session?.userId ?? null,
  });
}
