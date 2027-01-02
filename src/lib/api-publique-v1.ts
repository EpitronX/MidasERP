import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { estAutoriseParScope, obtenirJetonApiPublique } from "./autorisation";

// API publique versionnee /api/public/v1 (Phase 1, P1.10) : logique pure et
// testable (erreurs RFC 7807, pagination par curseur, tri, selection de
// champs), sans acces base. Les routes v1 reutilisent les schemas zod et les
// tables de l'API existante (/api/public/*), qui reste servie a l'identique.

export const LIMITE_PAR_DEFAUT = 50;
export const LIMITE_MAX = 100;

export type SensTri = "asc" | "desc";

export type TriListe = {
  champ: string;
  sens: SensTri;
};

// Curseur opaque (base64url d'un JSON { v, i }) : v = valeur de la colonne
// triee pour la derniere ligne recue, i = son id (departage des egalites).
export type CurseurListe = {
  valeur: string;
  id: string;
};

export type OptionsListe = {
  trisAutorises: readonly string[];
  triParDefaut: string;
  champsAutorises: readonly string[];
};

export type RequeteListe =
  | {
      ok: true;
      limite: number;
      curseur: CurseurListe | null;
      tri: TriListe;
      champs: string[] | null;
    }
  | {
      ok: false;
      statut: number;
      titre: string;
      detail: string;
    };

export type Probleme = {
  type: string;
  title: string;
  status: number;
  detail?: string;
};

// Reponse d'erreur RFC 7807 (application/problem+json), utilisee par toute
// l'API v1 (400, 401, 403, 404, 429...).
export function reponseProbleme(status: number, title: string, detail?: string): NextResponse {
  const corps: Probleme = { type: "about:blank", title, status };
  if (detail) corps.detail = detail;
  return new NextResponse(JSON.stringify(corps), {
    status,
    headers: { "content-type": "application/problem+json; charset=utf-8" },
  });
}

// Controle d'acces v1 : jeton Bearer (verifie localement, Ed25519) puis
// scope "table:droit". Repond en problem+json contrairement a
// verifierDroitApiPublique (format { error } conserve pour /api/public/*).
export async function verifierDroitApiV1(
  request: NextRequest,
  table: string,
  droit: "lecture" | "ecriture" | "suppression",
): Promise<NextResponse | null> {
  const jeton = await obtenirJetonApiPublique(request);
  if (!jeton) {
    return reponseProbleme(401, "Jeton invalide, expire ou absent");
  }
  if (!estAutoriseParScope(jeton.scopes, table, droit)) {
    return reponseProbleme(403, "Scope insuffisant");
  }
  return null;
}

export function encoderCurseur(curseur: CurseurListe): string {
  return Buffer.from(JSON.stringify({ v: curseur.valeur, i: curseur.id }), "utf8").toString(
    "base64url",
  );
}

export function decoderCurseur(texte: string): CurseurListe | null {
  // Borne defensive : un curseur legitime est une petite charge JSON encodee.
  if (texte.length === 0 || texte.length > 1024) return null;
  try {
    const brut: unknown = JSON.parse(Buffer.from(texte, "base64url").toString("utf8"));
    if (typeof brut !== "object" || brut === null) return null;
    const enregistrement: Record<string, unknown> = { ...brut };
    const valeur = enregistrement.v;
    const id = enregistrement.i;
    if (typeof valeur !== "string" || typeof id !== "string") return null;
    if (valeur === "" || id === "") return null;
    return { valeur, id };
  } catch {
    return null;
  }
}

function analyserTri(valeur: string | null, options: OptionsListe): TriListe | null {
  const exprime = valeur ?? options.triParDefaut;
  const sens: SensTri = exprime.startsWith("-") ? "desc" : "asc";
  const champ = exprime.startsWith("-") ? exprime.slice(1) : exprime;
  if (!options.trisAutorises.includes(champ)) return null;
  return { champ, sens };
}

function analyserChamps(
  valeur: string | null,
  champsAutorises: readonly string[],
): string[] | null | "invalide" {
  if (valeur === null) return null;

  const demandes = [
    ...new Set(
      valeur
        .split(",")
        .map((champ) => champ.trim())
        .filter((champ) => champ !== ""),
    ),
  ];
  if (demandes.length === 0) return "invalide";
  if (demandes.some((champ) => !champsAutorises.includes(champ))) return "invalide";

  // id toujours present : permet de rappeler un element par son identifiant.
  if (!demandes.includes("id")) demandes.push("id");
  return demandes;
}

export function analyserRequeteListe(
  recherche: URLSearchParams,
  options: OptionsListe,
): RequeteListe {
  const limiteBrute = recherche.get("limite");
  let limite = LIMITE_PAR_DEFAUT;
  if (limiteBrute !== null) {
    if (!/^\d+$/.test(limiteBrute)) {
      return {
        ok: false,
        statut: 400,
        titre: "Parametre limite invalide",
        detail: "limite doit etre un entier entre 1 et 100",
      };
    }
    const valeur = Number.parseInt(limiteBrute, 10);
    if (valeur < 1 || valeur > LIMITE_MAX) {
      return {
        ok: false,
        statut: 400,
        titre: "Parametre limite invalide",
        detail: "limite doit etre un entier entre 1 et 100",
      };
    }
    limite = valeur;
  }

  const tri = analyserTri(recherche.get("tri"), options);
  if (!tri) {
    return {
      ok: false,
      statut: 400,
      titre: "Parametre tri invalide",
      detail: `tri doit designer un champ parmi : ${options.trisAutorises.join(", ")} (prefixe - pour un ordre decroissant)`,
    };
  }

  const curseurBrut = recherche.get("curseur");
  let curseur: CurseurListe | null = null;
  if (curseurBrut !== null) {
    curseur = decoderCurseur(curseurBrut);
    if (!curseur) {
      return {
        ok: false,
        statut: 400,
        titre: "Parametre curseur invalide",
        detail: "curseur doit etre une valeur opaque renvoyee par la page precedente",
      };
    }
  }

  const champs = analyserChamps(recherche.get("champs"), options.champsAutorises);
  if (champs === "invalide") {
    return {
      ok: false,
      statut: 400,
      titre: "Parametre champs invalide",
      detail: `champs doit etre une liste separee par des virgules parmi : ${options.champsAutorises.join(", ")}`,
    };
  }

  return { ok: true, limite, curseur, tri, champs };
}

export function filtrerChamps(
  ligne: Record<string, unknown>,
  champs: readonly string[] | null,
): Record<string, unknown> {
  if (!champs) return ligne;
  const resultat: Record<string, unknown> = {};
  for (const champ of champs) {
    if (Object.hasOwn(ligne, champ)) {
      resultat[champ] = ligne[champ];
    }
  }
  return resultat;
}

export function enveloppeListe(
  donnees: Record<string, unknown>[],
  curseurSuivant: string | null,
): { donnees: Record<string, unknown>[]; curseurSuivant: string | null } {
  return { donnees, curseurSuivant };
}
