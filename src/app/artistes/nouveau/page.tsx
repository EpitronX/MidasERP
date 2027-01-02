import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import ArtisteForm from "./artiste-form";

export const dynamic = "force-dynamic";

export default async function NouvelArtistePage() {
  // Garde de rôle (défense en profondeur, même principe que /documents) :
  // création d'un artiste = droit `ecriture` sur `artistes`. Placée
  // AVANT toute requête : le formulaire n'est jamais rendu sans droit.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "artistes", "ecriture")) {
    redirect("/");
  }

  return (
    <main>
      <h1>Nouvel artiste</h1>
      <ArtisteForm />
    </main>
  );
}
