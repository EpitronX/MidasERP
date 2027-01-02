import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifierJetonSession } from "@/lib/auth";
import { db } from "@/db";
import { parametresEntite, tauxTva } from "@/db/schema-metier";
import ConfigurationInitialeForm from "./configuration-initiale-form";

export const dynamic = "force-dynamic";

export default async function ConfigurationInitialePage() {
  const magasinCookies = await cookies();
  const session = verifierJetonSession(magasinCookies.get("session")?.value ?? "");

  if (!session || session.role !== "administrateur") {
    redirect("/");
  }

  const [entite] = await db.select().from(parametresEntite).limit(1);
  const taux = await db.select().from(tauxTva);

  const entiteInitiale = entite
    ? {
        id: entite.id,
        nom: entite.nom,
        formeJuridique: entite.formeJuridique,
        siret: entite.siret,
        adresseLigne1: entite.adresseLigne1,
        adresseLigne2: entite.adresseLigne2,
        codePostal: entite.codePostal,
        ville: entite.ville,
        pays: entite.pays,
        tvaIntracommunautaire: entite.tvaIntracommunautaire,
        telephone: entite.telephone,
        email: entite.email,
        siteWeb: entite.siteWeb,
        deviseReference: entite.deviseReference,
        onboardingTermineLe: entite.onboardingTermineLe
          ? entite.onboardingTermineLe.toISOString()
          : null,
      }
    : null;

  const tauxInitiaux = taux.map((t) => ({
    id: t.id,
    libelle: t.libelle,
    taux: String(t.taux),
    parDefaut: t.parDefaut,
    actif: t.actif,
  }));

  return (
    <main>
      <h1>Configuration initiale</h1>
      <p>
        Assistant de mise en route : renseignez l&apos;entité juridique, les taux de TVA,
        puis importez vos soldes d&apos;ouverture si besoin. Vous pouvez revenir ici à tout
        moment pour corriger ces informations.
      </p>
      <ConfigurationInitialeForm
        entiteInitiale={entiteInitiale}
        tauxInitiaux={tauxInitiaux}
      />
    </main>
  );
}