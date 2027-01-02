import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { listerMesTickets, obtenirMonQuotaSav } from "@/lib/sav-registre";

export const dynamic = "force-dynamic";

const LIBELLE_STATUT: Record<string, string> = {
  ouvert: "Ouvert",
  en_cours: "En cours",
  resolu: "Résolu",
  ferme: "Fermé",
};

export default async function SupportPage() {
  // Défense en profondeur (même principe que /pilotage et /erreurs) : la
  // barre de navigation filtre déjà /support via la MATRICE "tickets"
  // (administrateur, gestionnaire), mais un accès direct à l'URL reste
  // bloqué ici, avant toute requête au registre central.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );
  if (!session || !estAutorise(session.role as Role, "tickets", "lecture")) {
    redirect("/");
  }

  const [tickets, quota] = await Promise.all([listerMesTickets(), obtenirMonQuotaSav()]);

  return (
    <main>
      <h1>Support</h1>

      {tickets === undefined ? (
        <p>
          Le service SAV est momentanément indisponible. Réessayez plus tard, ou
          contactez MIDAS directement.
        </p>
      ) : (
        <>
          {estAutorise(session.role as Role, "tickets", "lecture") && quota && (
            <p>
              {quota.plafond === null
                ? "Forfait de maintenance : non configuré pour votre palier (Custom)."
                : `Tickets ce mois-ci : ${quota.ticketsCeMois}/${quota.plafond}${
                    quota.horsForfait
                      ? " — au-delà du forfait inclus, ce ticket est traité en régie."
                      : ""
                  }`}
            </p>
          )}
          <Link href="/support/nouveau">Nouveau ticket</Link>
          <table>
            <thead>
              <tr>
                <th>Sujet</th>
                <th>Statut</th>
                <th>Priorité</th>
                <th>Ouvert le</th>
              </tr>
            </thead>
            <tbody>
              {tickets.map((ticket) => (
                <tr key={ticket.id}>
                  <td>
                    <Link href={`/support/${ticket.id}`}>{ticket.sujet}</Link>
                  </td>
                  <td>{LIBELLE_STATUT[ticket.statut] ?? ticket.statut}</td>
                  <td>{ticket.priorite}</td>
                  <td>{new Date(ticket.createdAt).toLocaleDateString("fr-FR")}</td>
                </tr>
              ))}
              {tickets.length === 0 && (
                <tr>
                  <td colSpan={4}>Aucun ticket pour le moment.</td>
                </tr>
              )}
            </tbody>
          </table>
        </>
      )}
    </main>
  );
}
