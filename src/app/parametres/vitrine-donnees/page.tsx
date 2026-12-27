import { db } from "@/db";
import { vitrineInformations } from "@/db/schema-metier";
import { portfolioActif } from "@/lib/vitrine-portfolio";
import ParametresVitrineForm from "@/app/parametres-vitrine/parametres-vitrine-form";
import ExportDonneesBouton from "./export-donnees-bouton";
import PreferencesLivraisonNotifications from "./preferences-livraison-notifications";

export const dynamic = "force-dynamic";

export default async function VitrineDonneesPage() {
  const [informations] = await db.select().from(vitrineInformations).limit(1);
  const portfolio = await portfolioActif();

  return (
    <section aria-labelledby="vitrine-donnees-titre">
      <h2 id="vitrine-donnees-titre">Vitrine & données</h2>

      <fieldset>
        <legend>Page publique de billetterie</legend>
        {!portfolio ? (
          <p role="alert">
            Option &quot;portfolio vitrine&quot; non activée sur votre
            offre : ces informations ne seront pas visibles tant
            qu&apos;elle n&apos;est pas activée. Contactez votre éditeur
            pour l&apos;ajouter.
          </p>
        ) : (
          <p>Activée : visible sur /vitrine/informations et /vitrine/evenements.</p>
        )}
        <ParametresVitrineForm informations={informations ?? null} />
      </fieldset>

      <fieldset>
        <legend>Préférences de notifications</legend>
        <p>
          Choisissez comment recevoir les alertes activées dans l&apos;écran
          Notifications : immédiatement, ou regroupées une fois par jour.
        </p>
        <PreferencesLivraisonNotifications />
      </fieldset>

      <fieldset>
        <legend>Export complet des données</legend>
        <p>
          Télécharge un ZIP contenant un fichier CSV par table principale
          (événements, contacts, billets, mouvements, adhérents,
          cotisations, documents, artistes). Pour de très gros volumes, un
          export asynchrone avec stockage est à l&apos;étude dans un autre
          chantier ; ce bouton reste la version synchrone, utilisable dès
          maintenant.
        </p>
        <ExportDonneesBouton />
      </fieldset>
    </section>
  );
}
