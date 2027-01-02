import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { consulterMonTicket } from "@/lib/sav-registre";
import { idSchema } from "@/lib/validation";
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
  // Garde de rôle (défense en profondeur, même principe que /pilotage) :
  // placée AVANT toute requête au registre central.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "tickets", "lecture")) {
    redirect("/");
  }

  const { id } = await params;

  // IDOR trans-locataire (audit P2 B1) : un identifiant non UUID ne part
  // jamais vers le registre central, il est rejeté en 404 local.
  if (!idSchema.safeParse(id).success) {
    notFound();
  }

  const resultat = await consulterMonTicket(id);

  // Registre central injoignable / non configuré / en erreur : on
  // l'annonce plutôt que de simuler un 404 (audit P2-3, cf. B2 du rapport
  // support) — seuls un ticket réellement absent (ou rattaché à un autre
  // locataire) retombent sur le 404.
  if (resultat.statut === "indisponible") {
    return (
      <main>
        <h1>Support</h1>
        <p>
          Le service SAV est momentanément indisponible. Réessayez plus tard, ou
          contactez MIDAS directement.
        </p>
      </main>
    );
  }

  if (resultat.statut === "introuvable") {
    notFound();
  }

  const ticket = resultat.ticket;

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
