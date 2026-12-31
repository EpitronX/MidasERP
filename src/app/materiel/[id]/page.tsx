import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { materiel } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { idSchema } from "@/lib/validation";
import MaterielForm from "../materiel-form";

export const dynamic = "force-dynamic";

export default async function MaterielDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // Garde de rôle (défense en profondeur, même principe que /documents) :
  // la MATRICE est deny-by-default. Placée AVANT toute requête.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "materiel", "lecture")) {
    redirect("/");
  }

  const { id } = await params;

  // Validation de l'identifiant AVANT la requête : un id non-UUID ne part
  // pas en base (404 propre, même comportement que les routes API).
  if (!idSchema.safeParse(id).success) {
    notFound();
  }

  const [item] = await db
    .select()
    .from(materiel)
    .where(eq(materiel.id, id))
    .limit(1);

  if (!item) {
    notFound();
  }

  // Droit `suppression` : la MATRICE n'autorise que l'administrateur sur
  // `materiel` → le bouton est masqué aux autres rôles (T-084V1).
  const peutSupprimer = estAutorise(
    session.role as Role,
    "materiel",
    "suppression",
  );

  return (
    <main>
      <h1>{item.nom}</h1>
      <MaterielForm item={item} peutSupprimer={peutSupprimer} />
    </main>
  );
}
