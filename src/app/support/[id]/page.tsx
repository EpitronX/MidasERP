import { notFound } from "next/navigation";
import { obtenirMonTicket } from "@/lib/sav-registre";
import ReponseTicketForm from "../reponse-ticket-form";

export const dynamic = "force-dynamic";

const LIBELLE_STATUT: Record<string, string> = {
  ouvert: "Ouvert",
  en_cours: "En cours",
  resolu: "Résolu",
  ferme: "Fermé",
};

export default async function SupportDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const ticket = await obtenirMonTicket(id);

  if (ticket === undefined) {
    notFound();
  }

  return (
    <main>
      <h1>{ticket.sujet}</h1>
      <p>
        Statut : {LIBELLE_STATUT[ticket.statut] ?? ticket.statut} — ouvert le{" "}
        {new Date(ticket.createdAt).toLocaleDateString("fr-FR")}
      </p>
      <ul>
        {ticket.messages.map((message) => (
          <li key={message.id}>
            <strong>{message.auteur === "editeur" ? "MIDAS" : "Vous"}</strong>
            {message.auteurNom ? ` (${message.auteurNom})` : ""} —{" "}
            {new Date(message.createdAt).toLocaleString("fr-FR")}
            <p>{message.contenu}</p>
          </li>
        ))}
      </ul>
      <ReponseTicketForm ticketId={ticket.id} />
    </main>
  );
}
