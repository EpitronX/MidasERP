import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { contacts } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { clauseResponsable } from "@/lib/rls";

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

  // P1 scoping (arbitrage Q-C1, GO COORD1) : même périmètre que l'API
  // sœur `src/app/api/contacts/route.ts:26` — les rôles filtrés
  // (gestionnaire, mc, cf. src/lib/rls.ts ROLES_FILTRES) ne voient que
  // leurs contacts (ou non assignés) ; administrateur/pilotage/editeur
  // restent en vue globale (clauseResponsable = undefined).
  const liste = await db
    .select()
    .from(contacts)
    .where(clauseResponsable(session, contacts.responsableId));

  return (
    <main>
      <h1>Contacts</h1>
      <Link href="/contacts/nouveau">Nouveau contact</Link>
      <table aria-label="Liste des contacts">
        <thead>
          <tr>
            <th scope="col">Nom</th>
            <th scope="col">Email</th>
            <th scope="col">Accepte les e-mails</th>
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