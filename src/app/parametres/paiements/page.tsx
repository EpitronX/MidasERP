import { db } from "@/db";
import { parametresDocuments, parametresPaiements } from "@/db/schema-metier";
import PaiementsForm from "./paiements-form";

export const dynamic = "force-dynamic";

export default async function PaiementsPage() {
  const [parametres] = await db.select().from(parametresPaiements).limit(1);
  const [documents] = await db.select().from(parametresDocuments).limit(1);

  const masquer = (valeur: string | null) =>
    valeur ? { configure: true, indice: valeur.slice(-4) } : { configure: false, indice: null };

  return (
    <section aria-labelledby="paiements-titre">
      <h2 id="paiements-titre">Paiements & connexions</h2>
      <p>
        Les clés enregistrées ici ne sont jamais réaffichées en clair,
        seuls leurs 4 derniers caractères sont montrés pour vérification.
      </p>
      <PaiementsForm
        parametres={
          parametres
            ? {
                stripeClePublique: parametres.stripeClePublique,
                stripeCleSecrete: masquer(parametres.stripeCleSecrete),
                stripeWebhookSecret: masquer(parametres.stripeWebhookSecret),
                helloassoClientId: parametres.helloassoClientId,
                helloassoClientSecret: masquer(parametres.helloassoClientSecret),
                helloassoOrganisationSlug: parametres.helloassoOrganisationSlug,
              }
            : null
        }
        ibanCompteBancaire={documents?.iban ?? null}
      />
    </section>
  );
}
