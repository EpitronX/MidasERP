import { asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { clients, messagesTicket, tickets } from "@/db/schema";
import { obtenirQuotaSav } from "@/lib/sav-quota";
import SavReponseForm from "../sav-reponse-form";

export const dynamic = "force-dynamic";

export default async function SavDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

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
