// Appelle, depuis le conteneur d'un client, l'exécution d'un module du
// store sur le registre central (REGISTRE_URL + CLIENT_ID, même principe
// que src/lib/vitrine-portfolio.ts). Contrairement à la vérification de
// licence (D13), il n'y a pas de repli pertinent sur "dernière valeur
// connue" : la sortie d'un module est produite à la demande, donc une
// indisponibilité du registre central se traduit par un échec explicite
// à afficher ("module indisponible pour l'instant"), jamais par une
// erreur bloquante pour le reste de l'application cliente.
export type ResultatExecutionModuleClient =
  | { disponible: true; sortie: unknown }
  | { disponible: false; raison: string };

export async function executerModuleDistant(
  moduleSlug: string,
  fonctionExportee: string,
  entree?: unknown,
): Promise<ResultatExecutionModuleClient> {
  const urlRegistre = process.env.REGISTRE_URL;
  const clientId = process.env.CLIENT_ID;
  if (!urlRegistre || !clientId) {
    return { disponible: false, raison: "non_configure" };
  }

  try {
    const reponse = await fetch(
      `${urlRegistre}/api/store/modules/${encodeURIComponent(moduleSlug)}/executer`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId, fonctionExportee, entree }),
        signal: AbortSignal.timeout(5000),
      },
    );

    const corps = await reponse.json().catch(() => null);
    if (!reponse.ok) {
      return { disponible: false, raison: corps?.error ?? "erreur_inconnue" };
    }

    return { disponible: true, sortie: corps.sortie };
  } catch {
    return { disponible: false, raison: "registre_injoignable" };
  }
}
