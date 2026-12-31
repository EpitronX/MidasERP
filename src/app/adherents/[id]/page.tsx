import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { adherents, contacts } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { idSchema } from "@/lib/validation";
import AdherentForm from "../adherent-form";
import Chatter from "@/components/chatter/chatter";

export const dynamic = "force-dynamic";

export default async function AdherentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // Garde de rôle (défense en profondeur, même principe que /pilotage) :
  // la lecture d'un adhérent exige le droit `lecture` sur `adherents`.
  // Placée AVANT toute requête DB.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "adherents", "lecture")) {
    redirect("/");
  }

  // Segment d'URL attendu : uuid d'adhérent (idSchema, cf. src/lib/validation.ts).
  if (!idSchema.safeParse(id).success) {
    notFound();
  }

  const [adherent] = await db
    .select()
    .from(adherents)
    .where(eq(adherents.id, id))
    .limit(1);

  if (!adherent) {
    notFound();
  }

  const contactsDisponibles = await db
    .select({ id: contacts.id, nom: contacts.nom })
    .from(contacts);

  return (
    <main>
      <h1>Adhérent</h1>
      <AdherentForm
        adherent={adherent}
        contactsDisponibles={contactsDisponibles}
      />
      <Chatter entiteType="adherent" entiteId={adherent.id} />
    </main>
  );
}
