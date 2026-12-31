import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { evenements } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { idSchema } from "@/lib/validation";
import EvenementForm from "./evenement-form";
import DiffusionChecklist from "./diffusion-checklist";
import Chatter from "@/components/chatter/chatter";

export const dynamic = "force-dynamic";

export default async function EvenementPage({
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

  if (!session || !estAutorise(session.role as Role, "evenements", "lecture")) {
    redirect("/");
  }

  const { id } = await params;

  // Validation de l'identifiant AVANT la requête : un id non-UUID ne part
  // pas en base (404 propre, même comportement que les routes API).
  if (!idSchema.safeParse(id).success) {
    notFound();
  }

  const [evenement] = await db
    .select()
    .from(evenements)
    .where(eq(evenements.id, id))
    .limit(1);

  if (!evenement) {
    notFound();
  }

  // Le bouton de suppression dépend du droit `evenements/suppression`
  // (MATRICE deny-by-default : administrateur seul) — la suppression serveur
  // est déjà refusée par la route API, on n'affiche pas un bouton qui échoue.
  const peutSupprimer = estAutorise(
    session.role as Role,
    "evenements",
    "suppression",
  );

  return (
    <main>
      <h1>{evenement.nom}</h1>
      <EvenementForm evenement={evenement} peutSupprimer={peutSupprimer} />
      <DiffusionChecklist
        evenementId={evenement.id}
        communicationForcee={evenement.communicationForcee}
      />
      <Chatter entiteType="evenement" entiteId={evenement.id} />
    </main>
  );
}
