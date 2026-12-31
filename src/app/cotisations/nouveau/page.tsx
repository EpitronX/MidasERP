import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { adherents, contacts } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import CotisationForm from "../cotisation-form";

export const dynamic = "force-dynamic";

export default async function NouvelleCotisationPage() {
  // Garde de rôle (défense en profondeur, même principe que /pilotage) :
  // la création exige le droit `ecriture` sur `cotisations`, et la page
  // charge l'annuaire PII (id + contacts.nom) : droit `lecture` sur
  // `adherents` aussi. Les deux AVANT le db.select.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (
    !session ||
    !estAutorise(session.role as Role, "cotisations", "ecriture") ||
    !estAutorise(session.role as Role, "adherents", "lecture")
  ) {
    redirect("/");
  }

  const adherentsDisponibles = await db
    .select({ id: adherents.id, nom: contacts.nom })
    .from(adherents)
    .leftJoin(contacts, eq(adherents.contactId, contacts.id));

  return (
    <main>
      <h1>Nouvelle cotisation</h1>
      <CotisationForm
        adherentsDisponibles={adherentsDisponibles.map((a) => ({
          id: a.id,
          nom: a.nom ?? "Adhérent sans contact",
        }))}
      />
    </main>
  );
}
