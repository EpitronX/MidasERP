// Fournisseur de traduction (DeepL). Lazy comme src/lib/stripe.ts : ne
// lit DEEPL_API_KEY qu'au premier usage réel, jamais à l'évaluation du
// module. Non testé avec une vraie clé (aucune fournie pendant le
// développement) : à vérifier avant la première exécution réelle.

export function traductionConfiguree(): boolean {
  return Boolean(process.env.DEEPL_API_KEY);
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

// D4 : langues de traduction de l'interface de gestion et des PDF générés,
// configurables séparément de la vitrine publique (public visé différent :
// équipe interne/artistes plutôt que visiteurs).
export function languesCiblesInterface(): string[] {
  return listeDepuisEnv("INTERFACE_LANGUES_CIBLES");
}

// Ne retient que les langues réellement configurées (VITRINE_LANGUES_CIBLES) :
// un ?lang= arbitraire dans l'URL ne doit jamais déclencher une recherche
// de traduction inexistante ni laisser deviner des langues non prévues.
export function langueValide(demandee: string | undefined | null): string | null {
  if (!demandee) return null;
  const majuscule = demandee.toUpperCase();
  return languesCibles().includes(majuscule) ? majuscule : null;
}

// L'API DeepL distingue un hôte gratuit (api-free.deepl.com) d'un hôte
// payant (api.deepl.com) ; une clé gratuite se termine par ":fx".
function urlApi(): string {
  const cle = process.env.DEEPL_API_KEY ?? "";
  return cle.endsWith(":fx")
    ? "https://api-free.deepl.com/v2/translate"
    : "https://api.deepl.com/v2/translate";
}

export async function traduireTexte(texte: string, langueCible: string): Promise<string> {
  const cle = process.env.DEEPL_API_KEY;
  if (!cle) {
    throw new Error("DEEPL_API_KEY n'est pas défini");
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
    throw new Error(`DeepL a répondu ${reponse.status}`);
  }

  const corps = (await reponse.json()) as { translations: { text: string }[] };
  return corps.translations[0]?.text ?? texte;
}
