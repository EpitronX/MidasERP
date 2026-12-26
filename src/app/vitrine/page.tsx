import Link from "next/link";
import { and, count, desc, eq, gte, inArray } from "drizzle-orm";
import { db } from "@/db";
import { evenements, lieux, pagesPubliques, pagesPubliquesTraductions } from "@/db/schema-metier";
import BadgeMidasErp from "@/components/badge-midaserp";
import CarteBillet from "@/components/carte-billet";
import PiedPageLegal from "@/components/pied-page-legal";
import { estExpiree } from "@/lib/expiration-pages";
import { portfolioActif } from "@/lib/vitrine-portfolio";
import { styleCreatifActif } from "@/lib/vitrine-style";
import { langueValide } from "@/lib/traduction";
import { themeActuel } from "@/lib/theme";
import SelecteurLangue from "@/components/selecteur-langue";
import BoutonTheme from "@/components/bouton-theme";
import EntreeAnimee from "@/components/entree-animee";
import LoupeVerre from "@/components/loupe-verre";
import VagueLumineuse from "@/components/vague-lumineuse";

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

  let evenementsAVenir = 0;
  let prochainEvenement: { nom: string; date: string; lieuNom: string | null } | null = null;
  if (creatif && portfolio) {
    const aujourdhui = new Date().toISOString().slice(0, 10);
    const [{ valeur }] = await db
      .select({ valeur: count() })
      .from(evenements)
      .where(and(gte(evenements.date, aujourdhui), eq(evenements.archive, false)));
    evenementsAVenir = valeur;

    const [premier] = await db
      .select({ nom: evenements.nom, date: evenements.date, lieuNom: lieux.nom })
      .from(evenements)
      .leftJoin(lieux, eq(evenements.lieuId, lieux.id))
      .where(and(gte(evenements.date, aujourdhui), eq(evenements.archive, false)))
      .orderBy(evenements.date)
      .limit(1);
    prochainEvenement = premier ?? null;
  }

  return (
    <main className={creatif ? "vitrine vitrine--creatif" : "vitrine"}>
      {creatif ? (
        <div className="vitrine-hero">
          <VagueLumineuse />
          <EntreeAnimee>
            <div className="vitrine-hero__texte">
              <h1>Actualités</h1>
              <SelecteurLangue cheminBase="/vitrine" langueActuelle={langue} />
              {portfolio && (
                <p>
                  <Link href="/vitrine/evenements">Événements à venir</Link>
                  {" · "}
                  <Link href="/vitrine/informations">Informations</Link>
                </p>
              )}
            </div>
          </EntreeAnimee>
          <EntreeAnimee delai={0.15}>
            <div className="vitrine-hero__vignette">
              {prochainEvenement ? (
                <>
                  <span className="vitrine-hero__vignette-libelle">Prochainement</span>
                  <span className="vitrine-hero__vignette-titre">{prochainEvenement.nom}</span>
                  <span className="vitrine-hero__vignette-date">
                    {new Date(prochainEvenement.date).toLocaleDateString("fr-FR", {
                      day: "numeric",
                      month: "long",
                    })}
                    {prochainEvenement.lieuNom ? ` · ${prochainEvenement.lieuNom}` : ""}
                  </span>
                </>
              ) : (
                <span className="vitrine-hero__vignette-libelle">MIDAS</span>
              )}
            </div>
          </EntreeAnimee>
        </div>
      ) : (
        <>
          <h1>Actualités</h1>
          <SelecteurLangue cheminBase="/vitrine" langueActuelle={langue} />
          <BoutonTheme theme={theme} />
          {portfolio && (
            <p>
              <Link href="/vitrine/evenements">Événements à venir</Link>
              {" · "}
              <Link href="/vitrine/informations">Informations</Link>
            </p>
          )}
        </>
      )}
      {creatif ? (
        <LoupeVerre>
          <div className="grille-stats">
            <div className="tuile-stat">
              <div className="tuile-stat__valeur">{liste.length}</div>
              <div className="tuile-stat__libelle">Actualités publiées</div>
            </div>
            {portfolio && (
              <div className="tuile-stat">
                <div className="tuile-stat__valeur">{evenementsAVenir}</div>
                <div className="tuile-stat__libelle">Événements à venir</div>
              </div>
            )}
          </div>
          <ul>
            {liste.map((page, index) => (
              <CarteBillet
                key={page.id}
                index={index}
                href={langue ? `/vitrine/${page.id}?lang=${langue.toLowerCase()}` : `/vitrine/${page.id}`}
                date={page.date}
                titre={titresTraduits.get(page.id) ?? page.titre}
                creatif={creatif}
              />
            ))}
          </ul>
        </LoupeVerre>
      ) : (
        <ul>
          {liste.map((page, index) => (
            <CarteBillet
              key={page.id}
              index={index}
              href={langue ? `/vitrine/${page.id}?lang=${langue.toLowerCase()}` : `/vitrine/${page.id}`}
              date={page.date}
              titre={titresTraduits.get(page.id) ?? page.titre}
              creatif={creatif}
            />
          ))}
        </ul>
      )}
      {liste.length === 0 && <p>Aucune actualité pour l&apos;instant.</p>}
      <BadgeMidasErp />
      {creatif && (
        <p className="credit-photo">
          Photo :{" "}
          <a href="https://www.pexels.com" target="_blank" rel="noopener noreferrer">
            Pexels
          </a>
        </p>
      )}
      <PiedPageLegal />
    </main>
  );
}
