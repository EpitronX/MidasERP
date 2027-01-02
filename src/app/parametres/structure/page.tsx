import { db } from "@/db";
import { parametresEntite, parametresFinanciers } from "@/db/schema-metier";
import StructureForm from "./structure-form";

export const dynamic = "force-dynamic";

export default async function StructurePage() {
  const [entite] = await db.select().from(parametresEntite).limit(1);
  const [financiers] = await db.select().from(parametresFinanciers).limit(1);

  return (
    <section aria-labelledby="structure-titre">
      <h2 id="structure-titre">Structure & identité</h2>
      <p>
        Choisissez le profil juridique de votre structure. Il adapte les
        obligations fiscales proposées dans l&apos;onglet Fiscalité &amp;
        comptabilité (voir aussi <a href="/parametres-financiers">Paramètres
        financiers</a> pour les taux de réserve de trésorerie).
      </p>
      <StructureForm
        entite={entite ?? null}
        profilOrganisation={financiers?.profilOrganisation ?? "association"}
        tauxReserveUrssaf={financiers?.tauxReserveUrssaf ?? null}
        tauxReserveTva={financiers?.tauxReserveTva ?? null}
      />
    </section>
  );
}
