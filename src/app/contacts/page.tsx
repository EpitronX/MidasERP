import Link from "next/link";
import { db } from "@/db";
import { contacts } from "@/db/schema-metier";

export const dynamic = "force-dynamic";

export default async function ContactsPage() {
  const liste = await db.select().from(contacts);

  return (
    <main>
      <h1>Contacts</h1>
      <Link href="/contacts/nouveau">Nouveau contact</Link>
      <table>
        <thead>
          <tr>
            <th scope="col">Nom</th>
            <th scope="col">Email</th>
            <th scope="col">Accepte les e-mails</th>
          </tr>
        </thead>
        <tbody>
          {liste.map((contact) => (
            <tr key={contact.id}>
              <td>
                <Link href={`/contacts/${contact.id}`}>{contact.nom}</Link>
              </td>
              <td>{contact.email}</td>
              <td>{contact.accepteEmails ? "Oui" : "Non"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
