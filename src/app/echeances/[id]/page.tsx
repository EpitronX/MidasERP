import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { echeances } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { idSchema } from "@/lib/validation";
import EcheanceForm from "../echeance-form";

export const dynamic = "force-dynamic";

export default async function EcheanceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // Garde de rôle (défense en profondeur, même principe que /pilotage) :
  // la MATRICE est deny-by-default. Placée AVANT toute requête DB.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "echeances", "lecture")) {
    redirect("/");
  }

  if (!idSchema.safeParse(id).success) {
    notFound();
  }

  // Le bouton de suppression dépend du droit `echeances/suppression`
  // (MATRICE deny-by-default : administrateur seul) — la suppression serveur
  // est déjà refusée par la route API, on n'affiche pas un bouton qui échoue.
  const peutSupprimer = estAutorise(
    session.role as Role,
    "echeances",
    "suppression",
  );

  const [echeance] = await db
    .select()
    .from(echeances)
    .where(eq(echeances.id, id))
    .limit(1);

  if (!echeance) {
    notFound();
  }

  return (
    <main>
      <h1>{echeance.libelle}</h1>
      <EcheanceForm echeance={echeance} peutSupprimer={peutSupprimer} />
    </main>
  );
}
