import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { contacts } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { accesAutorise } from "@/lib/rls";
import { idSchema } from "@/lib/validation";
import ContactForm from "./contact-form";
import Chatter from "@/components/chatter/chatter";

export const dynamic = "force-dynamic";

export default async function ContactPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  // Barre de navigation déjà filtrée par MATRICE ("contacts"), mais on
  // vérifie aussi ici l'accès direct à l'URL (défense en profondeur, même
  // principe que /pilotage).
  if (!session || !estAutorise(session.role as Role, "contacts", "lecture")) {
    redirect("/");
  }

  // Segment d'URL attendu : uuid de contact (idSchema, cf. src/lib/validation.ts).
  if (!idSchema.safeParse(id).success) {
    notFound();
  }

  const [contact] = await db
    .select()
    .from(contacts)
    .where(eq(contacts.id, id))
    .limit(1);

  if (!contact) {
    notFound();
  }

  // P1 scoping (arbitrage Q-C1, GO COORD1) : miroir page du patron API
  // `src/app/api/evenements/[id]/route.ts:32-34` (et
  // `src/app/api/contacts/[id]/export/route.ts:34`) — un contact d'un
  // autre responsable est hors périmètre = 404 (notFound(), jamais 403,
  // pour ne pas révéler l'existence). Rôles non filtrés
  // (administrateur, pilotage, editeur) : accesAutorise = true, vue
  // globale conservée (src/lib/rls.ts ROLES_FILTRES).
  if (!accesAutorise(session, contact.responsableId)) {
    notFound();
  }

  // T-084V1 : bouton de suppression réservé aux rôles ayant le droit
  // "suppression" sur "contacts" dans la MATRICE (administrateur seul).
  const peutSupprimer = estAutorise(
    session.role as Role,
    "contacts",
    "suppression",
  );

  return (
    <main>
      <h1>{contact.nom}</h1>
      <ContactForm contact={contact} peutSupprimer={peutSupprimer} />
      <Chatter entiteType="contact" entiteId={contact.id} />
    </main>
  );
}
