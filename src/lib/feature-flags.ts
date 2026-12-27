import { initialize, type Context, type Unleash } from "unleash-client";

// Feature flags pour déployer les améliorations UI progressivement, via une
// instance Unleash (open-source) partagée par l'éditeur entre tous les
// clients (voir infra/docker-compose.yml, service "unleash", même principe
// que le registre central). UNLEASH_URL absent = aucun client n'a de flag
// actif (comportement inchangé), jamais une erreur bloquante : même
// philosophie de repli non bloquant que la vérification de licence (D13).

let client: Unleash | null = null;
let initialise = false;

function obtenirClient(): Unleash | null {
  const url = process.env.UNLEASH_URL;
  if (!url) return null;

  if (!initialise) {
    initialise = true;
    client = initialize({
      url,
      appName: "midaserp",
      customHeaders: process.env.UNLEASH_API_TOKEN
        ? { Authorization: process.env.UNLEASH_API_TOKEN }
        : undefined,
    });
    // Unleash gère déjà ses propres tentatives de reconnexion ; on se
    // contente d'éviter qu'une erreur réseau fasse planter le process (le
    // SDK retombe alors sur la valeur de repli fournie à isEnabled ci-dessous).
    client.on("error", () => {});
  }

  return client;
}

// Identifie ce conteneur client dans Unleash (ciblage par clientId), pour
// activer un flag sur un sous-ensemble de clients pendant un rollout
// progressif. Même variable que REGISTRE_URL/CLIENT_ID (voir
// src/lib/vitrine-portfolio.ts).
function contexteClient(contexte: Partial<Context> = {}): Context {
  return {
    ...contexte,
    properties: {
      clientId: process.env.CLIENT_ID ?? "",
      ...contexte.properties,
    },
  };
}

// Évalue un flag Unleash. Toujours désactivé (false) si Unleash n'est pas
// configuré ou injoignable : jamais de fonctionnalité qui apparaît ou
// disparaît par surprise à cause d'un problème réseau.
export function fonctionnaliteActive(nom: string, contexte?: Partial<Context>): boolean {
  const instance = obtenirClient();
  if (!instance) return false;
  return instance.isEnabled(nom, contexteClient(contexte), false);
}
