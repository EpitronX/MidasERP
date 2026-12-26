import { db } from "@/db";
import { erreursApplication } from "@/db/schema-metier";
import { verifierJetonSession } from "@/lib/auth";

type TypeErreur = "serveur" | "client";

const LONGUEUR_MAX_MESSAGE = 2000;
const LONGUEUR_MAX_PILE = 10000;
const LONGUEUR_MAX_ROUTE = 500;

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
export async function enregistrerErreur(parametres: {
  type: TypeErreur;
  message: string;
  pile?: string | null;
  route?: string | null;
  methode?: string | null;
  utilisateurId?: string | null;
}): Promise<void> {
  try {
    await db.insert(erreursApplication).values({
      type: parametres.type,
      message: parametres.message.slice(0, LONGUEUR_MAX_MESSAGE),
      pile: parametres.pile?.slice(0, LONGUEUR_MAX_PILE) ?? null,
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

  await enregistrerErreur({
    type: "serveur",
    message: erreur instanceof Error ? erreur.message : String(erreur),
    pile: erreur instanceof Error ? (erreur.stack ?? null) : null,
    route: requete.path ?? null,
    methode: requete.method ?? null,
    utilisateurId: session?.userId ?? null,
  });
}
