import { db } from "@/db";
import { erreursApplication } from "@/db/schema-metier";
import { verifierJetonSession } from "@/lib/auth";

type TypeErreur = "serveur" | "client";

const LONGUEUR_MAX_MESSAGE = 2000;
const LONGUEUR_MAX_PILE = 10000;
const LONGUEUR_MAX_ROUTE = 500;

// Message servi aux clients lorsque le message d'origine est entièrement
// technique (pile, requête SQL, chemin de fichier…) ou vide après
// assainissement : formulation française générique, sans aucun contexte
// interne (T-033).
const MESSAGE_ERREUR_GENRIQUE = "Une erreur interne est survenue.";

// Résultat d'une sérialisation d'erreur destinée à une réponse (JSON) ou à
// un journal : en production, seul le message (nettoyé des secrets et des
// détails internes) est conservé — jamais la pile d'appel.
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

// Détails internes interdits dans toute exposition d'erreur (T-033) : une
// déclaration SQL, un signal d'erreur de la base, une pile d'appel
// incorporée au message, un chemin de fichier ou une variable
// d'environnement ne doivent jamais atteindre un client — ni la ligne
// relue depuis GET /api/erreurs. Un message ordinaire (français, sans
// artefact technique) n'est pas modifié.
const MOTIFS_DETAILS_INTERNES: ReadonlyArray<[RegExp, string]> = [
  // lignes de pile incorporées au message : «     at fonction (…) »
  [/[ \t]+at\s+[^\n\r]+/g, " "],
  // en-tête d'exception en tête de message : « TypeError: … », « Error: … »
  [/^(?:[A-Za-z]*Error|Exception)\s*:\s*/, ""],
  // déclaration SQL et son contenu, jusqu'au « ; » ou à la fin du message
  [
    /\b(?:SELECT|INSERT\s+INTO|UPDATE|DELETE\s+FROM|MERGE\s+INTO|CREATE\s+(?:OR\s+REPLACE\s+)?(?:TABLE|INDEX|VIEW)|ALTER\s+TABLE|DROP\s+(?:TABLE|INDEX|VIEW)|TRUNCATE(?:\s+TABLE)?)\b[\s\S]*?(?:;|$)/gi,
    " [requête SQL masquée]",
  ],
  // signaux d'erreur PostgreSQL : livrent le nom des contraintes, des
  // relations et des colonnes
  [
    /\b(?:duplicate key value violates unique constraint|relation\s+"[^"]+"\s+(?:already exists|does not exist)|foreign key constraint|check constraint|syntax error at or near|null value in column "[^"]+"|violates\s+[a-z-]+\s+constraint)[^;.\n]*/gi,
    " [erreur base de données masquée]",
  ],
  // chemin de fichier Windows absolu : « C:\app\src\module.ts »
  [/\b[A-Za-z]:\\[^\s"'<>|]+/g, " [chemin masqué]"],
  // référence source : « src/lib/module.ts:12:5 » ou chemin à extension
  [
    /\b(?:(?:[\w.@-]+\/)+[\w.-]+\.(?:ts|tsx|js|jsx|mjs|cjs|json|sql|log|ya?ml|env)(?:\.local)?(?::\d+){0,2}|[\w.-]+\.(?:ts|tsx|js|jsx|mjs|cjs)(?::\d+){1,2})\b/g,
    " [fichier masqué]",
  ],
  // variable d'environnement « NOM_DE_VARIABLE=… » (les clés en minuscules
  // sont déjà masquées par masquerSecrets)
  [/\b[A-Z][A-Z0-9_]{2,}=\S*/g, " [variable masquée]"],
];

// Point unique de décision sur l'environnement (T-037) : la pile d'appel
// n'est stockée ni exposée qu'en dehors de production. Centralisé ici pour
// que les deux voies (sérialisation et insertion en base) ne puissent jamais
// diverger — l'une masque et pas l'autre serait une fuite. Ne lève jamais.
function environnementProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

// Identifiant de corrélation d'erreur : permet de rattacher une erreur aux
// journaux serveur pour le diagnostic. Conservation côté log uniquement (T-033) :
// il n'est jamais ajouté au message renvoyé au client ni à la ligne stockée
// en base. Ne lève jamais.
function genererIdCorrelation(): string {
  const horodatage = Date.now().toString(36);
  const aleatoire = Math.random().toString(36).slice(2, 10);
  return `err-${horodatage}-${aleatoire}`;
}

// Retire les éléments d'identification d'un texte d'erreur. Ne lève jamais.
export function masquerSecrets(texte: string): string {
  return MOTIFS_SECRETS.reduce(
    (accumulateur, [motif, remplacement]) =>
      accumulateur.replace(motif, remplacement),
    texte,
  );
}

// Assainit un message d'erreur avant toute exposition (réponse JSON ou ligne
// de journal relue depuis l'interface) : secrets masqués, puis détails
// internes retirés (pile, SQL, base, chemins, variables d'environnement),
// puis longueur bornée. Si le message réduit n'est plus qu'un résidu
// technique, on renvoie le message générique en français. Ne lève jamais.
export function assainirMessageErreur(message: string): string {
  const sansSecrets = masquerSecrets(message);
  const sansDetails = MOTIFS_DETAILS_INTERNES.reduce(
    (accumulateur, [motif, remplacement]) =>
      accumulateur.replace(motif, remplacement),
    sansSecrets,
  ).trim();

  // Les emplacements de remplacement (« [masqué] », « [requête SQL
  // masquée] »…) ne sont pas du contenu exploitable : si plus rien ne reste,
  // le message d'origine était purement technique.
  const residu = sansDetails.replace(/\[[^\]]*\]/g, " ").trim();
  if (!residu) return MESSAGE_ERREUR_GENRIQUE;

  return sansDetails.slice(0, LONGUEUR_MAX_MESSAGE);
}

// Sérialise une erreur pour une réponse ou un journal :
// - NODE_ENV=production : jamais de pile d'appel ni de détail interne, seul
//   le message (nettoyé des secrets et des détails techniques, borné en
//   longueur) est exposé ;
// - développement/test : pile conservée explicitement pour le diagnostic.
// Point unique de décision (T-033, T-037) : toute nouvelle exposition
// d'erreur doit passer par cette fonction.
export function serialiserErreur(erreur: unknown): ErreurSerialisee {
  const brut =
    erreur instanceof Error ? erreur.message : String(erreur ?? "Erreur");
  const error = assainirMessageErreur(brut);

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
// La ligne est ensuite exposée par GET /api/erreurs et /erreurs : on n'y
// écrit donc ni pile en production ni message non assaini (T-033) — la pile
// reste acquise en développement/test, et le journal serveur (voir
// enregistrerErreurServeur) conserve le détail complet.
export async function enregistrerErreur(parametres: {
  type: TypeErreur;
  message: string;
  pile?: string | null;
  route?: string | null;
  methode?: string | null;
  utilisateurId?: string | null;
  // Identifiant de corrélation fourni par l'appelant serveur : tracé dans
  // les journaux uniquement, jamais stocké ni exposé (T-033).
  idCorrelation?: string;
}): Promise<void> {
  try {
    const pileAutorisee = !environnementProduction();
    await db.insert(erreursApplication).values({
      type: parametres.type,
      // Message assaini : ni secret, ni détail interne (SQL, pile, chemin,
      // variable d'environnement), longueur bornée — la ligne est lisible
      // depuis GET /api/erreurs sans exposer de contexte interne.
      message: assainirMessageErreur(parametres.message),
      pile: pileAutorisee
        ? (parametres.pile?.slice(0, LONGUEUR_MAX_PILE) ?? null)
        : null,
      route: parametres.route?.slice(0, LONGUEUR_MAX_ROUTE) ?? null,
      methode: parametres.methode ?? null,
      utilisateurId: parametres.utilisateurId ?? null,
    });
  } catch (erreurInsertion) {
    // Côté log uniquement : l'identifiant de corrélation sert à rattacher
    // cette ligne d'échec aux journaux serveur.
    const idCorrelation = parametres.idCorrelation ?? genererIdCorrelation();
    console.error(
      `[erreurs] corrélation=${idCorrelation} — échec de l'enregistrement d'une erreur applicative :`,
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

  // Journal serveur : seul endroit où le message brut et la pile complète
  // restent consultables en production (ni l'un ni l'autre ne sont stockés
  // en base ni renvoyés au client). L'identifiant de corrélation n'existe
  // que dans ces journaux (T-033).
  const idCorrelation = genererIdCorrelation();
  const detail =
    erreur instanceof Error
      ? (erreur.stack ?? erreur.message)
      : String(erreur ?? "Erreur");
  console.error(
    `[erreurs] corrélation=${idCorrelation} route=${requete.path ?? "-"} méthode=${requete.method ?? "-"}`,
    masquerSecrets(detail),
  );

  // Sérialisation unique : en production, ni pile ni détail interne ne
  // quittent le serveur (T-033) ; en développement/test, la pile est
  // conservée.
  const serialise = serialiserErreur(erreur);

  await enregistrerErreur({
    type: "serveur",
    message: serialise.error,
    pile: serialise.pile ?? null,
    route: requete.path ?? null,
    methode: requete.method ?? null,
    utilisateurId: session?.userId ?? null,
    idCorrelation,
  });
}
