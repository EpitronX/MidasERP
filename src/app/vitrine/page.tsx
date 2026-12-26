import Link from "next/link";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { pagesPubliques, pagesPubliquesTraductions } from "@/db/schema-metier";
import BadgeMidasErp from "@/components/badge-midaserp";
import CarteBillet from "@/components/carte-billet";
import { estExpiree } from "@/lib/expiration-pages";
import { portfolioActif } from "@/lib/vitrine-portfolio";
import { styleCreatifActif } from "@/lib/vitrine-style";
import { langueValide } from "@/lib/traduction";
import { themeActuel } from "@/lib/theme";
import SelecteurLangue from "@/components/selecteur-langue";
import BoutonTheme from "@/components/bouton-theme";
import SceneCreativeClient from "@/components/scene-creative-client";

export const dynamic = "force-dynamic";

// Vitrine publique, sans connexion : annonces visibles par les visiteurs
// extérieurs sur le sous-domaine du client.
export default async function VitrinePage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  const langue = langueValide((await searchParams).lang);

  const resultats = await db
    .select({
      id: pagesPubliques.id,
      titre: pagesPubliques.titre,
      date: pagesPubliques.date,
      expireLe: pagesPubliques.expireLe,
    })
    .from(pagesPubliques)
    .where(eq(pagesPubliques.publie, true))
    .orderBy(desc(pagesPubliques.date));

  const liste = resultats.filter((page) => !estExpiree(page.expireLe));

  const traductions = langue && liste.length > 0
    ? await db
        .select({ pagePubliqueId: pagesPubliquesTraductions.pagePubliqueId, titre: pagesPubliquesTraductions.titre })
        .from(pagesPubliquesTraductions)
        .where(
          and(
            inArray(
              pagesPubliquesTraductions.pagePubliqueId,
              liste.map((page) => page.id),
            ),
            eq(pagesPubliquesTraductions.langue, langue),
          ),
        )
    : [];
  const titresTraduits = new Map(
    traductions.map((traduction) => [traduction.pagePubliqueId, traduction.titre]),
  );

  const portfolio = await portfolioActif();
  const creatif = await styleCreatifActif();
  const theme = await themeActuel();

  return (
    <main className={creatif ? "vitrine vitrine--creatif" : "vitrine"}>
      {creatif && (
        <div className="scene-creative">
          <SceneCreativeClient />
        </div>
      )}
      <h1>Actualités</h1>
      <SelecteurLangue cheminBase="/vitrine" langueActuelle={langue} />
      {!creatif && <BoutonTheme theme={theme} />}
      {portfolio && (
        <p>
          <Link href="/vitrine/evenements">Événements à venir</Link>
          {" · "}
          <Link href="/vitrine/informations">Informations</Link>
        </p>
      )}
      <ul>
        {liste.map((page) => (
          <CarteBillet
            key={page.id}
            href={langue ? `/vitrine/${page.id}?lang=${langue.toLowerCase()}` : `/vitrine/${page.id}`}
            date={page.date}
            titre={titresTraduits.get(page.id) ?? page.titre}
            creatif={creatif}
          />
        ))}
      </ul>
      {liste.length === 0 && <p>Aucune actualité pour l&apos;instant.</p>}
      <BadgeMidasErp />
    </main>
  );
}
