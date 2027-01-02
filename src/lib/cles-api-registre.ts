// Appels du conteneur client vers le registre central pour la gestion
// des clés de l'API publique (REGISTRE_URL + CLIENT_ID), même principe
// non bloquant que sav-registre.ts (D13) : si le registre est injoignable,
// l'écran /parametres-api l'affiche sans faire planter l'application.
import { estSentinelleEnv } from "@/lib/env";

export type CleApi = {
  id: string;
  nom: string;
  scopes: string[];
  derniereUtilisation: string | null;
  revoqueeLe: string | null;
  createdAt: string;
};

export type JetonCleApi = {
  jeton: string;
  expiresAt: string;
  scopes: string[];
};

function valeurRegistre(nom: "REGISTRE_URL" | "CLIENT_ID" | "CLES_API_CLE_INTERNE"): string | undefined {
  const valeur = process.env[nom];
  if (typeof valeur !== "string") return undefined;
  const nettoyee = valeur.trim();
  if (nettoyee === "" || estSentinelleEnv(nettoyee)) return undefined;
  return nettoyee;
}

function configuration(): { urlRegistre: string; clientId: string; cleInterne: string } | undefined {
  const urlRegistre = valeurRegistre("REGISTRE_URL");
  const clientId = valeurRegistre("CLIENT_ID");
  const cleInterne = valeurRegistre("CLES_API_CLE_INTERNE");
  if (!urlRegistre || !clientId || !cleInterne) return undefined;
  return { urlRegistre, clientId, cleInterne };
}

function enTetesRegistre(cleInterne: string): Record<string, string> {
  return { "x-cle-interne": cleInterne };
}

async function appelRegistre<T>(
  chemin: string,
  options?: RequestInit,
): Promise<T | undefined> {
  const config = configuration();
  if (!config) return undefined;

  try {
    const reponse = await fetch(`${config.urlRegistre}${chemin}`, {
      ...options,
      headers: { ...enTetesRegistre(config.cleInterne), ...options?.headers },
      signal: AbortSignal.timeout(5000),
    });
    if (!reponse.ok) return undefined;
    return (await reponse.json()) as T;
  } catch {
    return undefined;
  }
}

export async function listerMesClesApi(): Promise<CleApi[] | undefined> {
  const config = configuration();
  if (!config) return undefined;
  return appelRegistre<CleApi[]>(
    `/api/cles-api?clientId=${encodeURIComponent(config.clientId)}`,
  );
}

export async function creerMaCleApi(donnees: {
  nom: string;
  scopes: string[];
}): Promise<(Pick<CleApi, "id" | "nom" | "scopes" | "createdAt"> & { secret: string }) | undefined> {
  const config = configuration();
  if (!config) return undefined;
  return appelRegistre(`/api/cles-api`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clientId: config.clientId, ...donnees }),
  });
}

export async function revoquerMaCleApi(id: string): Promise<boolean> {
  const config = configuration();
  if (!config) return false;

  try {
    const reponse = await fetch(
      `${config.urlRegistre}/api/cles-api/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...enTetesRegistre(config.cleInterne) },
        body: JSON.stringify({ clientId: config.clientId }),
        signal: AbortSignal.timeout(5000),
      },
    );
    return reponse.ok;
  } catch {
    return false;
  }
}

export async function emettreJetonCleApi(secret: string): Promise<JetonCleApi | undefined> {
  const config = configuration();
  if (!config) return undefined;
  return appelRegistre<JetonCleApi>("/api/cles-api/jeton", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clientId: config.clientId, secret }),
  });
}
