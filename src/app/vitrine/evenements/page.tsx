import { notFound } from "next/navigation";
import { and, asc, eq, gte, ne } from "drizzle-orm";
import { db } from "@/db";
import { evenements, lieux } from "@/db/schema-metier";
import { portfolioActif } from "@/lib/vitrine-portfolio";
import { styleCreatifActif } from "@/lib/vitrine-style";
import { langueValide } from "@/lib/traduction";
import { themeActuel } from "@/lib/theme";
import BadgeMidasErp from "@/components/badge-midaserp";
import CarteBillet from "@/components/carte-billet";
import PiedPageLegal from "@/components/pied-page-legal";
import SelecteurLangue from "@/components/selecteur-langue";
import BoutonTheme from "@/components/bouton-theme";

export const dynamic = "force-dynamic";

// Option payante (portfolio vitrine) : événements à venir, publics et
// sans connexion. Jamais les événements annulés ou archivés, jamais les
// champs internes (budget, artistes...). Noms d'événements non traduits
// (souvent des noms propres) : seule la mise en page suit la langue.
export default async function VitrineEvenementsPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  if (!(await portfolioActif())) {
    notFound();
  }

  const langue = langueValide((await searchParams).lang);

  const aujourdhui = new Date().toISOString().slice(0, 10);

  const liste = await db
    .select({
      id: evenements.id,
      nom: evenements.nom,
      date: evenements.date,
      lieuNom: lieux.nom,
      lieuVille: lieux.ville,
    })
    .from(evenements)
    .leftJoin(lieux, eq(evenements.lieuId, lieux.id))
    .where(
      and(
        eq(evenements.archive, false),
        ne(evenements.statut, "annule"),
        gte(evenements.date, aujourdhui),
      ),
    )
    .orderBy(asc(evenements.date));

  const creatif = await styleCreatifActif();
  const theme = await themeActuel();

  return (
    <main className={creatif ? "vitrine vitrine--creatif" : "vitrine"}>
      <h1>Événements à venir</h1>
      <SelecteurLangue cheminBase="/vitrine/evenements" langueActuelle={langue} />
      {!creatif && <BoutonTheme theme={theme} />}
      <ul>
        {liste.map((evenement, index) => (
          <CarteBillet
            key={evenement.id}
            index={index}
            date={evenement.date}
            titre={evenement.nom}
            meta={
              evenement.lieuNom
                ? `${evenement.lieuNom}${evenement.lieuVille ? `, ${evenement.lieuVille}` : ""}`
                : undefined
            }
            creatif={creatif}
          />
        ))}
      </ul>
      {liste.length === 0 && <p>Aucune date programmée pour l&apos;instant.</p>}
      <BadgeMidasErp />
      <PiedPageLegal />
    </main>
  );
}
