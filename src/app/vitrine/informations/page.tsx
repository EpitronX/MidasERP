import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { vitrineInformations, vitrineInformationsTraductions } from "@/db/schema-metier";
import { portfolioActif } from "@/lib/vitrine-portfolio";
import { styleCreatifActif } from "@/lib/vitrine-style";
import { rendreTexteRiche } from "@/lib/texte-riche";
import { langueValide } from "@/lib/traduction";
import { themeActuel } from "@/lib/theme";
import BadgeMidasErp from "@/components/badge-midaserp";
import PiedPageLegal from "@/components/pied-page-legal";
import SelecteurLangue from "@/components/selecteur-langue";
import BoutonTheme from "@/components/bouton-theme";

export const dynamic = "force-dynamic";

// Option payante (portfolio vitrine) : informations générales, publiques
// et sans connexion.
export default async function VitrineInformationsPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  if (!(await portfolioActif())) {
    notFound();
  }

  const langue = langueValide((await searchParams).lang);

  const [informations] = await db.select().from(vitrineInformations).limit(1);

  const traduction =
    langue && informations
      ? (
          await db
            .select({ texte: vitrineInformationsTraductions.texte, horaires: vitrineInformationsTraductions.horaires })
            .from(vitrineInformationsTraductions)
            .where(
              and(
                eq(vitrineInformationsTraductions.vitrineInformationsId, informations.id),
                eq(vitrineInformationsTraductions.langue, langue),
              ),
            )
            .limit(1)
        )[0]
      : undefined;

  const texte = traduction?.texte ?? informations?.texte;
  const horaires = traduction?.horaires ?? informations?.horaires;
  const creatif = await styleCreatifActif();
  const theme = await themeActuel();

  return (
    <main className={creatif ? "vitrine vitrine--creatif" : "vitrine"}>
      <h1>Informations</h1>
      <SelecteurLangue cheminBase="/vitrine/informations" langueActuelle={langue} />
      {!creatif && <BoutonTheme theme={theme} />}
      {texte && <div dangerouslySetInnerHTML={{ __html: rendreTexteRiche(texte) }} />}
      <ul>
        {informations?.adresse && <li>Adresse : {informations.adresse}</li>}
        {informations?.telephone && <li>Téléphone : {informations.telephone}</li>}
        {informations?.email && <li>E-mail : {informations.email}</li>}
        {horaires && <li>Horaires : {horaires}</li>}
      </ul>
      <BadgeMidasErp />
      <PiedPageLegal />
    </main>
  );
}
