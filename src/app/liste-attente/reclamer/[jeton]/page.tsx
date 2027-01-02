import BadgeMidasErp from "@/components/badge-midaserp";
import ReclamerForm from "./reclamer-form";

export const dynamic = "force-dynamic";

// Public, sans connexion (cf. src/proxy.ts) : le jeton dans l'URL est la
// seule vérification, faite côté API (POST /api/liste-attente/reclamer),
// jamais ici.
export default async function ReclamerPage({
  params,
}: {
  params: Promise<{ jeton: string }>;
}) {
  const { jeton } = await params;

  return (
    <main>
      <BadgeMidasErp />
      <h1>Réclamer votre place</h1>
      <p>
        Une place vient de se libérer. La première personne à valider ce
        formulaire l&apos;obtient.
      </p>
      <ReclamerForm jeton={jeton} />
    </main>
  );
}
