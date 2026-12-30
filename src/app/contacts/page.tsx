import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { contacts } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function ContactsPage() {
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

  const liste = await db.select().from(contacts);

  return (
    <main>
      <h1>Contacts</h1>
      <Link href="/contacts/nouveau">Nouveau contact</Link>
      <table>
        <thead>
          <tr>
            <th>Nom</th>
            <th>Email</th>
            <th>Accepte les e-mails</th>
          </tr>
        </thead>
        <tbody>
          {liste.length === 0 ? (
            <tr>
              <td colSpan={3}>« Aucun contact pour le moment »</td>
            </tr>
          ) : (
            liste.map((contact) => (
              <tr key={contact.id}>
                <td>
                  <Link href={`/contacts/${contact.id}`}>{contact.nom}</Link>
                </td>
                <td data-openreplay-hidden>{contact.email}</td>
                <td>{contact.accepteEmails ? "Oui" : "Non"}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </main>
  );
}