import { eq } from "drizzle-orm";
import { db } from "@/db";
import { modules } from "@/db/schema";
import { notFound } from "next/navigation";
import AjouterPanierBouton from "@/components/ajouter-panier-bouton";

export const dynamic = "force-dynamic";

export default async function FicheModulePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const [module_] = await db
    .select()
    .from(modules)
    .where(eq(modules.slug, slug))
    .limit(1);

  if (!module_ || module_.statut !== "approuve") {
    notFound();
  }

  return (
    <main>
      <h1>{module_.nom}</h1>
      {module_.categorie && <p>{module_.categorie}</p>}
      <p>{module_.description}</p>
      <p>
        {module_.prixMensuelCentimes
          ? `${(module_.prixMensuelCentimes / 100).toFixed(2)} €/mois`
          : "Gratuit"}
      </p>
      {module_.prixMensuelCentimes ? (
        <AjouterPanierBouton
          module={{
            id: module_.id,
            nom: module_.nom,
            prixMensuelCentimes: module_.prixMensuelCentimes,
          }}
        />
      ) : (
        <p>Module gratuit — disponible sans achat.</p>
      )}
      <p>
        <a href={`/store/${module_.slug}/signaler`}>Signaler ce module</a>
      </p>
    </main>
  );
}
