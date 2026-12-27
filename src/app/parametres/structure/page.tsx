import { db } from "@/db";
import { organisationProfil } from "@/db/schema-metier";
import StructureForm from "./structure-form";

export const dynamic = "force-dynamic";

export default async function StructurePage() {
  const [profil] = await db.select().from(organisationProfil).limit(1);

  return (
    <section aria-labelledby="structure-titre">
      <h2 id="structure-titre">Structure & identité</h2>
      <p>
        Choisissez le profil juridique de votre structure. Il adapte les
        obligations fiscales proposées dans l&apos;onglet Fiscalité &amp;
        comptabilité.
      </p>
      <StructureForm profil={profil ?? null} />
    </section>
  );
}
