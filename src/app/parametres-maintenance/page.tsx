import { desc } from "drizzle-orm";
import { db } from "@/db";
import { maintenancesPlanifiees } from "@/db/schema-metier";
import FormulaireMaintenance from "./formulaire-maintenance";

export const dynamic = "force-dynamic";

export default async function ParametresMaintenancePage() {
  const annonces = await db
    .select()
    .from(maintenancesPlanifiees)
    .orderBy(desc(maintenancesPlanifiees.debutPrevuLe));

  return (
    <main>
      <h1>Bandeau de maintenance</h1>
      <p>
        Programmez une date de maintenance serveur : un bandeau d&apos;alerte
        s&apos;affiche automatiquement à tous les utilisateurs connectés dès
        que la date programmée est à moins de 24 heures (choix du
        27/12/2026). Pas de redéploiement nécessaire.
      </p>

      <FormulaireMaintenance />

      <table>
        <thead>
          <tr>
            <th>Date prévue</th>
            <th>Message</th>
            <th>Statut</th>
          </tr>
        </thead>
        <tbody>
          {annonces.map((annonce) => (
            <tr key={annonce.id}>
              <td>{new Date(annonce.debutPrevuLe).toLocaleString("fr-FR")}</td>
              <td>{annonce.message}</td>
              <td>
                {annonce.annuleeLe
                  ? "Annulée"
                  : new Date(annonce.debutPrevuLe) < new Date()
                    ? "Passée"
                    : "À venir"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
