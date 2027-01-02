import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { gedActive } from "@/lib/ged-activation";
import DocumentForm from "../document-form";

export const dynamic = "force-dynamic";

export default async function NouveauDocumentPage() {
  // Garde de rôle (défense en profondeur, même principe que /pilotage) :
  // la création exige le droit `ecriture` sur `documents`. Placée AVANT le
  // gate module et toute requête DB.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "documents", "ecriture")) {
    redirect("/");
  }

  // Gate module (fail-closed) : même écran que la liste quand la GED n'est
  // pas active sur le palier du client.
  const active = await gedActive();

  if (!active) {
    return (
      <main>
        <h1>Documents</h1>
        <p>
          La GED (gestion électronique de documents) est réservée aux paliers
          Pro et Custom.
        </p>
      </main>
    );
  }

  return (
    <main>
      <h1>Ajouter un document</h1>
      <DocumentForm />
    </main>
  );
}
