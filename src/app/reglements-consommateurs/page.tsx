import { desc } from "drizzle-orm";
import { db } from "@/db";
import { parametresMediation, reglementsConsommateurs } from "@/db/schema-metier";
import ParametresMediationForm from "./parametres-mediation-form";
import RetractationBouton from "./retractation-bouton";

export const dynamic = "force-dynamic";

const LIBELLES_TYPE: Record<string, string> = {
  billet_en_ligne: "Billet en ligne",
  cotisation_en_ligne: "Cotisation en ligne",
  autre_vente_a_distance: "Autre vente à distance",
};

export default async function ReglementsConsommateursPage() {
  const [mediation] = await db.select().from(parametresMediation).limit(1);
  const liste = await db
    .select()
    .from(reglementsConsommateurs)
    .orderBy(desc(reglementsConsommateurs.dateVente));

  return (
    <main>
      <h1>Conformité B2C, médiation et rétractation</h1>
      <p>
        Choix D3 : seules les ventes à distance (billetterie en ligne,
        cotisations en ligne, store) ouvrent un droit de rétractation de 14
        jours, jamais une vente sur place.
      </p>

      <h2>Mentions du médiateur de la consommation</h2>
      <p>
        Mention obligatoire sur les devis/factures adressés à des
        particuliers :{" "}
        {mediation?.nomMediateur
          ? `${mediation.nomMediateur}${
              mediation.siteUrlMediateur ? ` (${mediation.siteUrlMediateur})` : ""
            }`
          : "non renseignée"}
        .
      </p>
      <ParametresMediationForm mediation={mediation ?? null} />

      <h2>Règlements à distance</h2>
      <table>
        <thead>
          <tr>
            <th>Type</th>
            <th>Montant</th>
            <th>Date de vente</th>
            <th>Exécution immédiate (art. L221-28)</th>
            <th>Rétractation</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {liste.map((r) => (
            <tr key={r.id}>
              <td>{LIBELLES_TYPE[r.type] ?? r.type}</td>
              <td>{r.montant} €</td>
              <td>{new Date(r.dateVente).toLocaleDateString("fr-FR")}</td>
              <td>{r.accepteExecutionImmediate ? "Oui" : "Non"}</td>
              <td>{r.statutRetractation ?? "Non applicable"}</td>
              <td>
                {r.statutRetractation === "en_cours" && (
                  <RetractationBouton reglementId={r.id} />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
