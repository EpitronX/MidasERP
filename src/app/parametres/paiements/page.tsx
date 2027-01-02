import { db } from "@/db";
import { parametresDocuments, parametresPaiements } from "@/db/schema-metier";
import { dechiffrer, dechiffrerIBAN } from "@/lib/chiffrement";
import PaiementsForm from "./paiements-form";

export const dynamic = "force-dynamic";

type Masque = { configure: boolean; indice: string | null };

// Les secrets et l'IBAN sont chiffrés au repos : on ne doit jamais en
// réafficher la forme stockée telle quelle, seulement un indicateur
// "configuré" dérivé du texte déchiffré (ou l'IBAN en clair pour l'affichage).
async function masquer(chiffre: string | null): Promise<Masque> {
  if (!chiffre) return { configure: false, indice: null };
  try {
    const clair = await dechiffrer(chiffre);
    return { configure: true, indice: clair.slice(-4) };
  } catch {
    return { configure: true, indice: null };
  }
}

export default async function PaiementsPage() {
  const [parametres] = await db.select().from(parametresPaiements).limit(1);
  const [documents] = await db.select().from(parametresDocuments).limit(1);

  let ibanCompteBancaire: string | null = null;
  if (documents?.iban) {
    try {
      ibanCompteBancaire = await dechiffrerIBAN(documents.iban);
    } catch {
      ibanCompteBancaire = null;
    }
  }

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
                stripeCleSecrete: await masquer(parametres.stripeCleSecrete),
                stripeWebhookSecret: await masquer(parametres.stripeWebhookSecret),
                helloassoClientId: parametres.helloassoClientId,
                helloassoClientSecret: await masquer(parametres.helloassoClientSecret),
                helloassoOrganisationSlug: parametres.helloassoOrganisationSlug,
              }
            : null
        }
        ibanCompteBancaire={ibanCompteBancaire}
      />
    </section>
  );
}
