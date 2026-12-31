import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import NouveauTicketForm from "../nouveau-ticket-form";

export const dynamic = "force-dynamic";

export default async function NouveauTicketPage() {
  // Garde de rôle (défense en profondeur, même principe que /pilotage) :
  // la création exige le droit `ecriture` sur `tickets`. Placée AVANT le
  // rendu du formulaire.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "tickets", "ecriture")) {
    redirect("/");
  }

  return (
    <main>
      <h1>Nouveau ticket</h1>
      <NouveauTicketForm />
    </main>
  );
}
