import { db } from "@/db";
import { parametresOrganisation } from "@/db/schema-metier";
import ParametresOrganisationForm from "./parametres-organisation-form";

export const dynamic = "force-dynamic";

export default async function ParametresOrganisationPage() {
  const [parametres] = await db.select().from(parametresOrganisation).limit(1);

  return (
    <main>
      <h1>Profil d&apos;organisation</h1>
      <p>
        Choisi à l&apos;onboarding, modifiable ici à tout moment : adapte le
        vocabulaire de l&apos;interface (Adhérents/Cotisations pour une
        association, Clients/Règlements pour une micro-entreprise ou une
        PME) et les règles de TVA appliquées aux factures.
      </p>
      <ParametresOrganisationForm parametres={parametres ?? null} />
    </main>
  );
}
