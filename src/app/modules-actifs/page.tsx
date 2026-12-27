import { listerModulesSouscritsDistant } from "@/lib/modules-client";
import ModuleActif from "./module-actif";
import VisiteGuidee from "@/components/visite-guidee";

export const dynamic = "force-dynamic";

// Côté conteneur client : modules du store réellement souscrits par cette
// structure, avec un point d'entrée pour les lancer (voir
// src/lib/modules-client.ts et /api/modules-actifs/[slug]/executer).
export default async function ModulesActifsPage() {
  const resultat = await listerModulesSouscritsDistant();

  return (
    <main>
      <h1 data-tour="titre">Modules actifs</h1>
      <VisiteGuidee module="modules-actifs" />
      <p>
        Retrouvez ici les modules que votre structure a souscrits sur le{" "}
        <em>store de modules</em>, et lancez-les directement.
      </p>

      {!resultat.disponible && (
        <p role="alert">
          {resultat.raison === "non_configure"
            ? "Le store de modules n'est pas disponible pour votre structure."
            : "Le store de modules est momentanément indisponible. Réessayez dans quelques instants."}
        </p>
      )}

      {resultat.disponible && resultat.modules.length === 0 && (
        <p>Votre structure n&apos;a souscrit aucun module pour l&apos;instant.</p>
      )}

      {resultat.disponible && resultat.modules.length > 0 && (
        <ul>
          {resultat.modules.map((module_) => (
            <li key={module_.slug}>
              <ModuleActif module={module_} />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
