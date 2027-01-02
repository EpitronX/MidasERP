import { cookies } from "next/headers";
import { asc, eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { clients, messagesTicket, tickets } from "@/db/schema";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { obtenirQuotaSav } from "@/lib/sav-quota";
import { idSchema } from "@/lib/validation";
import SavReponseForm from "../sav-reponse-form";

export const dynamic = "force-dynamic";

export default async function SavDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // Garde de rôle (défense en profondeur) : conversations clients de tous
  // les comptes (registre central). Placée AVANT toute requête.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "tickets", "lecture")) {
    redirect("/");
  }

  const { id } = await params;

  // IDOR trans-locataire : un identifiant non UUID ne part jamais vers la
  // base, il est rejeté en 404 local.
  if (!idSchema.safeParse(id).success) {
    notFound();
  }

  const [ticket] = await db
    .select({
      id: tickets.id,
      sujet: tickets.sujet,
      statut: tickets.statut,
      priorite: tickets.priorite,
      createdAt: tickets.createdAt,
      clientId: tickets.clientId,
      clientNom: clients.nom,
    })
    .from(tickets)
    .innerJoin(clients, eq(clients.id, tickets.clientId))
    .where(eq(tickets.id, id))
    .limit(1);

  if (!ticket) {
    notFound();
  }

  const [messages, quota] = await Promise.all([
    db
      .select()
      .from(messagesTicket)
      .where(eq(messagesTicket.ticketId, id))
      .orderBy(asc(messagesTicket.createdAt)),
    obtenirQuotaSav(ticket.clientId),
  ]);

  return (
    <main>
      <h1>{ticket.sujet}</h1>
      <p>
        Client : {ticket.clientNom} — ouvert le{" "}
        {new Date(ticket.createdAt).toLocaleDateString("fr-FR")}
      </p>
      <p>
        {quota.plafond === null
          ? "Forfait SAV : non configuré (Custom, à négocier)."
          : `Tickets ce mois-ci : ${quota.ticketsCeMois}/${quota.plafond}${
              quota.horsForfait ? " — hors forfait, en régie" : ""
            }.`}
      </p>
      <ul>
        {messages.map((message) => (
          <li key={message.id}>
            <strong>{message.auteur === "editeur" ? "MIDAS" : ticket.clientNom}</strong>
            {message.auteurNom ? ` (${message.auteurNom})` : ""} —{" "}
            {new Date(message.createdAt).toLocaleString("fr-FR")}
            <p>{message.contenu}</p>
          </li>
        ))}
      </ul>
      <SavReponseForm
        ticketId={ticket.id}
        statutActuel={ticket.statut}
        prioriteActuelle={ticket.priorite}
      />
    </main>
  );
}
