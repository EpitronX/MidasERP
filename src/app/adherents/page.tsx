import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { adherents, contacts } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdherentsPage() {
  // Garde de rôle (défense en profondeur, même principe que /pilotage) :
  // la MATRICE est deny-by-default, `artiste`/`mc` n'ont aucun droit sur la
  // table `adherents`. Placée AVANT toute requête DB.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "adherents", "lecture")) {
    redirect("/");
  }

  const peutEcrire = estAutorise(session.role as Role, "adherents", "ecriture");

  const liste = await db
    .select({
      id: adherents.id,
      dateAdhesion: adherents.dateAdhesion,
      alerte: adherents.alerte,
      contactNom: contacts.nom,
    })
    .from(adherents)
    .leftJoin(contacts, eq(adherents.contactId, contacts.id));

  return (
    <main>
      <h1>Adhérents</h1>
      {peutEcrire && <Link href="/adherents/nouveau">Nouvel adhérent</Link>}
      <table>
        <thead>
          <tr>
            <th>Contact</th>
            <th>Date d&apos;adhésion</th>
            <th>Alerte</th>
          </tr>
        </thead>
        <tbody>
          {liste.length === 0 && (
            <tr>
              <td colSpan={3}>Aucun adhérent pour le moment.</td>
            </tr>
          )}
          {liste.map((adherent) => (
            <tr key={adherent.id}>
              <td>
                <Link href={`/adherents/${adherent.id}`}>
                  {adherent.contactNom ?? "Contact supprimé"}
                </Link>
              </td>
              <td>{adherent.dateAdhesion}</td>
              <td>{adherent.alerte ? "Oui" : "Non"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
