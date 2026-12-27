import { eq } from "drizzle-orm";
import { db } from "@/db";
import { campagnesProspection, messagesProspection } from "@/db/schema-metier";
import AjouterMessageForm from "./ajouter-message-form";
import ActionsMessage from "./actions-message";

export const dynamic = "force-dynamic";

export default async function CampagneProspectionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [campagne] = await db
    .select()
    .from(campagnesProspection)
    .where(eq(campagnesProspection.id, id));

  if (!campagne) {
    return (
      <main>
        <p>Campagne introuvable.</p>
      </main>
    );
  }

  const messages = await db
    .select()
    .from(messagesProspection)
    .where(eq(messagesProspection.campagneId, id));

  return (
    <main>
      <h1>{campagne.nom}</h1>
      <p>
        Canal : {campagne.canal} — Relance par défaut :{" "}
        {campagne.delaiRelanceJours} jours
      </p>

      <AjouterMessageForm campagneId={id} canal={campagne.canal} />

      <table>
        <thead>
          <tr>
            <th>Destinataire</th>
            <th>Statut</th>
            <th>Relance prévue</th>
            <th>Note de pilotage</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {messages.map((message) => (
            <tr key={message.id}>
              <td>{message.destinataireNom}</td>
              <td>{message.statut}</td>
              <td>
                {message.dateRelancePrevue
                  ? new Date(message.dateRelancePrevue).toLocaleDateString(
                      "fr-FR",
                    )
                  : "—"}
              </td>
              <td>{message.notePilotage ?? "—"}</td>
              <td>
                <ActionsMessage messageId={message.id} statut={message.statut} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
