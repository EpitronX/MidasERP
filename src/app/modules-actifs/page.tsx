import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { listerModulesSouscritsDistant } from "@/lib/modules-client";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { Panel } from "@/components/ui";
import ModuleActif from "./module-actif";

export const dynamic = "force-dynamic";

// Côté conteneur client : modules du store réellement souscrits par cette
// structure, avec un point d'entrée pour les lancer (voir
// src/lib/modules-client.ts et /api/modules-actifs/[slug]/executer).
export default async function ModulesActifsPage() {
  // Garde de rôle (défense en profondeur, même principe que /pilotage) :
  // la liste des modules souscrits dévoile les achats/activations de la
  // structure, la MATRICE est deny-by-default (table `abonnementsModules` :
  // admin/gestionnaire/pilotage en lecture, `mc`/`artiste`/`editeur` n'ont
  // aucun droit). Placée AVANT l'appel au registre distant (D13).
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (
    !session ||
    !estAutorise(session.role as Role, "abonnementsModules", "lecture")
  ) {
    redirect("/");
  }

  const resultat = await listerModulesSouscritsDistant();

  return (
    <main>
      <h1>Modules actifs</h1>
      <p>
        Retrouvez ici les modules que votre structure a souscrits sur le{" "}
        <em>store de modules</em>, et lancez-les directement.
      </p>

      {!resultat.disponible && (
        <Panel cut title="Store indisponible">
          <p role="alert">
            {resultat.raison === "non_configure"
              ? "Le store de modules n'est pas disponible pour votre structure."
              : "Le store de modules est momentanément indisponible. Réessayez dans quelques instants."}
          </p>
        </Panel>
      )}

      {resultat.disponible && resultat.modules.length === 0 && (
        <Panel cut title="Modules souscrits">
          <p>Votre structure n&apos;a souscrit aucun module pour l&apos;instant.</p>
        </Panel>
      )}

      {resultat.disponible && resultat.modules.length > 0 && (
        <Panel cut title="Modules souscrits">
          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: "1rem" }}>
            {resultat.modules.map((module_) => (
              <li key={module_.slug}>
                <ModuleActif module={module_} />
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </main>
  );
}
