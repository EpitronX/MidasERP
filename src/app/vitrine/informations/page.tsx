import { notFound } from "next/navigation";
import { db } from "@/db";
import { vitrineInformations } from "@/db/schema-metier";
import { portfolioActif } from "@/lib/vitrine-portfolio";
import { rendreTexteRiche } from "@/lib/texte-riche";
import BadgeMidasErp from "@/components/badge-midaserp";

export const dynamic = "force-dynamic";

// Option payante (portfolio vitrine) : informations générales, publiques
// et sans connexion.
export default async function VitrineInformationsPage() {
  if (!(await portfolioActif())) {
    notFound();
  }

  const [informations] = await db.select().from(vitrineInformations).limit(1);

  return (
    <main>
      <h1>Informations</h1>
      {informations?.texte && (
        <div
          dangerouslySetInnerHTML={{ __html: rendreTexteRiche(informations.texte) }}
        />
      )}
      <ul>
        {informations?.adresse && <li>Adresse : {informations.adresse}</li>}
        {informations?.telephone && <li>Téléphone : {informations.telephone}</li>}
        {informations?.email && <li>E-mail : {informations.email}</li>}
        {informations?.horaires && <li>Horaires : {informations.horaires}</li>}
      </ul>
      <BadgeMidasErp />
    </main>
  );
}
