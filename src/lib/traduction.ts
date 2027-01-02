// Fournisseur de traduction (DeepL). Lazy comme src/lib/stripe.ts : ne
// lit DEEPL_API_KEY qu'au premier usage reel, jamais a l'evaluation du
// module. Non teste avec une vraie cle (aucune fournie pendant le
// developpement) : a verifier avant la premiere execution reelle.

import { estSentinelleEnv } from "@/lib/env";

function cleDeepl(): string | undefined {
  const cle = process.env.DEEPL_API_KEY;
  if (typeof cle !== "string") return undefined;
  const nettoyee = cle.trim();
  if (nettoyee === "" || estSentinelleEnv(nettoyee)) return undefined;
  return nettoyee;
}

export function traductionConfiguree(): boolean {
  return cleDeepl() !== undefined;
}

function listeDepuisEnv(nomVariable: string): string[] {
  const valeur = process.env[nomVariable];
  if (!valeur) return [];
  return valeur
    .split(",")
    .map((langue) => langue.trim().toUpperCase())
    .filter(Boolean);
}

export function languesCibles(): string[] {
  return listeDepuisEnv("VITRINE_LANGUES_CIBLES");
}

// D4 : langues de traduction de l'interface de gestion et des PDF generes,
// configurables separement de la vitrine publique (public vise different :
// equipe interne/artistes plutot que visiteurs).
export function languesCiblesInterface(): string[] {
  return listeDepuisEnv("INTERFACE_LANGUES_CIBLES");
}

// Ne retient que les langues reellement configurees (VITRINE_LANGUES_CIBLES) :
// un ?lang= arbitraire dans l'URL ne doit jamais declencher une recherche
// de traduction inexistante ni laisser deviner des langues non prevues.
export function langueValide(demandee: string | undefined | null): string | null {
  if (!demandee) return null;
  const majuscule = demandee.toUpperCase();
  return languesCibles().includes(majuscule) ? majuscule : null;
}

// L'API DeepL distingue un hote gratuit (api-free.deepl.com) d'un hote
// payant (api.deepl.com) ; une cle gratuite se termine par ":fx".
function urlApi(): string {
  const cle = cleDeepl() ?? "";
  return cle.endsWith(":fx")
    ? "https://api-free.deepl.com/v2/translate"
    : "https://api.deepl.com/v2/translate";
}

export async function traduireTexte(texte: string, langueCible: string): Promise<string> {
  const cle = cleDeepl();
  if (!cle) {
    throw new Error("DEEPL_API_KEY n'est pas definie (ou valeur placeholder). Traduction desactivee.");
  }
  if (!texte.trim()) return texte;

  const reponse = await fetch(urlApi(), {
    method: "POST",
    headers: {
      Authorization: `DeepL-Auth-Key ${cle}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ text: [texte], target_lang: langueCible }),
  });

  if (!reponse.ok) {
    throw new Error(`DeepL a repondu ${reponse.status}`);
  }

  const corps = (await reponse.json()) as { translations: { text: string }[] };
  return corps.translations[0]?.text ?? texte;
}
