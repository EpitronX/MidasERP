import { db } from "@/db";
import { organisationProfil } from "@/db/schema-metier";
import FiscaliteForm from "./fiscalite-form";

export const dynamic = "force-dynamic";

export default async function FiscalitePage() {
  const [profil] = await db.select().from(organisationProfil).limit(1);

  if (!profil) {
    return (
      <section aria-labelledby="fiscalite-titre">
        <h2 id="fiscalite-titre">Fiscalité & comptabilité</h2>
        <p>
          Choisissez d&apos;abord votre profil juridique dans l&apos;onglet
          Structure &amp; identité : les règles fiscales applicables en
          dépendent.
        </p>
      </section>
    );
  }

  return (
    <section aria-labelledby="fiscalite-titre">
      <h2 id="fiscalite-titre">Fiscalité & comptabilité</h2>
      <FiscaliteForm profil={profil} />
    </section>
  );
}
