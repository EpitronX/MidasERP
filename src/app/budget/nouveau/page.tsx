import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import BudgetForm from "../budget-form";

export const dynamic = "force-dynamic";

export default async function NouvelleLigneBudgetPage() {
  // Garde de rôle (défense en profondeur, même principe que /pilotage) :
  // la création exige le droit `ecriture` sur `budget`. Placée AVANT toute
  // requête ou rendu.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "budget", "ecriture")) {
    redirect("/");
  }

  return (
    <main>
      <h1>Nouvelle ligne de budget</h1>
      <BudgetForm />
    </main>
  );
}
