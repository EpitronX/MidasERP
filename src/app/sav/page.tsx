import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { clients, tickets } from "@/db/schema";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

const LIBELLE_STATUT: Record<string, string> = {
  ouvert: "Ouvert",
  en_cours: "En cours",
  resolu: "Résolu",
  ferme: "Fermé",
};

export default async function SavPage() {
  // Garde de rôle (défense en profondeur) : vue centralisée des tickets de
  // TOUS les clients (registre central) = données sensibles. Placée AVANT
  // toute requête DB.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "tickets", "lecture")) {
    redirect("/");
  }

  const liste = await db
    .select({
      id: tickets.id,
      clientNom: clients.nom,
      sujet: tickets.sujet,
      statut: tickets.statut,
      priorite: tickets.priorite,
      createdAt: tickets.createdAt,
    })
    .from(tickets)
    .innerJoin(clients, eq(clients.id, tickets.clientId))
    .orderBy(desc(tickets.createdAt));

  return (
    <main>
      <h1>Tickets SAV</h1>
      <p>Vue centralisée, tous clients confondus.</p>
      <table>
        <thead>
          <tr>
            <th>Client</th>
            <th>Sujet</th>
            <th>Statut</th>
            <th>Priorité</th>
            <th>Ouvert le</th>
          </tr>
        </thead>
        <tbody>
          {liste.map((ticket) => (
            <tr key={ticket.id}>
              <td>{ticket.clientNom}</td>
              <td>
                <Link href={`/sav/${ticket.id}`}>{ticket.sujet}</Link>
              </td>
              <td>{LIBELLE_STATUT[ticket.statut] ?? ticket.statut}</td>
              <td>{ticket.priorite}</td>
              <td>{new Date(ticket.createdAt).toLocaleDateString("fr-FR")}</td>
            </tr>
          ))}
          {liste.length === 0 && (
            <tr>
              <td colSpan={5}>Aucun ticket pour le moment.</td>
            </tr>
          )}
        </tbody>
      </table>
    </main>
  );
}
