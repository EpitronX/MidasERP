import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { financements } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { idSchema } from "@/lib/validation";
import FinancementForm from "../financement-form";

export const dynamic = "force-dynamic";

export default async function FinancementDetailPage({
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

  if (
    !session ||
    !estAutorise(session.role as Role, "financements", "lecture")
  ) {
    redirect("/");
  }

  if (!idSchema.safeParse(id).success) {
    notFound();
  }

  // Le bouton de suppression dépend du droit `financements/suppression`
  // (MATRICE deny-by-default : administrateur seul) — la suppression serveur
  // est déjà refusée par la route API, on n'affiche pas un bouton qui échoue.
  const peutSupprimer = estAutorise(
    session.role as Role,
    "financements",
    "suppression",
  );

  const [financement] = await db
    .select()
    .from(financements)
    .where(eq(financements.id, id))
    .limit(1);

  if (!financement) {
    notFound();
  }

  return (
    <main>
      <h1>{financement.organisme}</h1>
      <FinancementForm
        financement={financement}
        peutSupprimer={peutSupprimer}
      />
    </main>
  );
}
