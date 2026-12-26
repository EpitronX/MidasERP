import { createPlugin } from "@extism/extism";
import type { CallContext } from "@extism/extism";
import { CAPACITES_DISPONIBLES, type CapaciteModule } from "./modules-capacites";

// Runtime d'exécution des modules du store (D1/D2 : sandbox WebAssembly à
// capacités dès la v1, via Extism/Wasmtime). Isolation par construction :
// pas de WASI (donc pas d'accès disque ni variables d'environnement), pas
// d'hôte réseau autorisé, pas de chemin de fichier exposé. La seule
// surface que voit un module est l'ensemble, explicitement listé, des
// fonctions hôte correspondant à ses capacités approuvées à la revue
// (jamais plus que ce que l'administrateur a validé).

export type ContexteClient = {
  nomClient: string;
  sousDomaine: string;
};

type FonctionsHote = NonNullable<Parameters<typeof createPlugin>[1]>["functions"];

// Construit la table des fonctions hôte réellement exposées à un module,
// restreinte aux capacités approuvées. Pure et testable sans WASM réel :
// c'est ici que D3 (liste fermée de capacités) est appliqué.
export function construireFonctionsHote(
  capacitesApprouvees: readonly string[],
  contexte: ContexteClient,
): FonctionsHote {
  const approuvees = new Set(
    capacitesApprouvees.filter((capacite): capacite is CapaciteModule =>
      (CAPACITES_DISPONIBLES as readonly string[]).includes(capacite),
    ),
  );

  const fonctions: NonNullable<FonctionsHote>["midas"] = {};

  if (approuvees.has("lire_identite_client")) {
    fonctions.lire_identite_client = (callContext: CallContext) =>
      callContext.store(JSON.stringify({ nom: contexte.nomClient, sousDomaine: contexte.sousDomaine }));
  }

  return { midas: fonctions };
}

export type ResultatExecutionModule = { succes: true; sortie: unknown } | { succes: false; erreur: string };

// Exécute une fonction exportée d'un module : charge le binaire WASM
// approuvé (jamais celui soumis par l'auteur, voir modulesVersions.wasmChemin,
// déposé uniquement par l'administrateur après revue), sans WASI ni accès
// réseau/disque, avec un temps d'exécution et une mémoire bornés.
export async function executerModule({
  wasmBytes,
  fonctionExportee,
  entree,
  capacitesApprouvees,
  contexteClient,
}: {
  wasmBytes: Uint8Array;
  fonctionExportee: string;
  entree: unknown;
  capacitesApprouvees: readonly string[];
  contexteClient: ContexteClient;
}): Promise<ResultatExecutionModule> {
  const plugin = await createPlugin(
    { wasm: [{ data: wasmBytes }] },
    {
      useWasi: false,
      allowedHosts: [],
      allowedPaths: {},
      memory: { maxPages: 16 }, // 16 * 64 Ko = 1 Mo, largement suffisant pour une transformation entrée/sortie
      timeoutMs: 2000,
      functions: construireFonctionsHote(capacitesApprouvees, contexteClient),
    },
  );

  try {
    const existe = await plugin.functionExists(fonctionExportee);
    if (!existe) {
      return { succes: false, erreur: `Fonction "${fonctionExportee}" introuvable dans le module.` };
    }

    const resultat = await plugin.call(fonctionExportee, JSON.stringify(entree ?? null));
    if (!resultat) {
      return { succes: false, erreur: "Le module n'a produit aucune sortie." };
    }

    return { succes: true, sortie: resultat.json() };
  } catch (erreur) {
    return { succes: false, erreur: erreur instanceof Error ? erreur.message : "Échec de l'exécution." };
  } finally {
    await plugin.close();
  }
}
