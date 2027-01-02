import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { budget } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { idSchema } from "@/lib/validation";
import BudgetForm from "../budget-form";

export const dynamic = "force-dynamic";

// Segment d'URL attendu : uuid de ligne de budget (lock T-063 libéré,
// consolidation T-088 : schéma partagé `idSchema` de src/lib/validation.ts).

export default async function BudgetDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // Garde de rôle (défense en profondeur, même principe que /pilotage) :
  // la lecture d'une ligne de budget exige le droit `lecture` sur `budget`.
  // Placée AVANT toute requête DB.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "budget", "lecture")) {
    redirect("/");
  }

  if (!idSchema.safeParse(id).success) {
    notFound();
  }

  // Le bouton de suppression dépend du droit `budget/suppression`
  // (MATRICE deny-by-default : administrateur seul) — la suppression serveur
  // est déjà refusée par la route API, on n'affiche pas un bouton qui échoue.
  const peutSupprimer = estAutorise(
    session.role as Role,
    "budget",
    "suppression",
  );

  const [ligne] = await db
    .select()
    .from(budget)
    .where(eq(budget.id, id))
    .limit(1);

  if (!ligne) {
    notFound();
  }

  return (
    <main>
      <h1>{ligne.poste}</h1>
      <BudgetForm ligne={ligne} peutSupprimer={peutSupprimer} />
    </main>
  );
}
