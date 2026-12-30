import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { budget } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import BudgetForm from "../budget-form";

export const dynamic = "force-dynamic";

// Segment d'URL attendu : uuid de ligne de budget (schéma local, cf.
// interdiction d'importer idSchema de src/lib/validation.ts — lock t063).
const idLocalSchema = z.string().uuid();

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

  if (!idLocalSchema.safeParse(id).success) {
    notFound();
  }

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
      <BudgetForm ligne={ligne} />
    </main>
  );
}
