import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { and, asc, eq, gte, ne } from "drizzle-orm";
import { db } from "@/db";
import { evenements, lieux } from "@/db/schema-metier";
import { portfolioActif } from "@/lib/vitrine-portfolio";
import { langueValide } from "@/lib/traduction";
import BadgeMidasErp from "@/components/badge-midaserp";
import PiedPageLegal from "@/components/pied-page-legal";
import SelecteurLangue from "@/components/selecteur-langue";

export const dynamic = "force-dynamic";

const TITRE_PAGE = "Événements à venir";
const DESCRIPTION_PAGE =
  "Programmation des événements à venir de l'association, ouverts au public.";

// Page publique de billetterie (vitrine) : balisage SEO pour un meilleur
// référencement et un aperçu correct au partage (réseaux sociaux,
// messageries). OpenGraph au niveau de la page ; le JSON-LD Schema.org/Event
// (un par événement) est injecté dans le corps, plus bas, car il dépend des
// données chargées par la page elle-même.
export const metadata: Metadata = {
  title: TITRE_PAGE,
  description: DESCRIPTION_PAGE,
  openGraph: {
    title: TITRE_PAGE,
    description: DESCRIPTION_PAGE,
    type: "website",
  },
};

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

  // Schema.org/Event, un par événement à venir : améliore l'apparence dans
  // les résultats de recherche (date, lieu) sans rien changer à l'affichage
  // visible de la page, qui reste la liste ci-dessous.
  const donneesStructurees = liste.map((evenement) => ({
    "@context": "https://schema.org",
    "@type": "Event",
    name: evenement.nom,
    startDate: evenement.date,
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    eventStatus: "https://schema.org/EventScheduled",
    ...(evenement.lieuNom
      ? {
          location: {
            "@type": "Place",
            name: evenement.lieuNom,
            ...(evenement.lieuVille
              ? { address: { "@type": "PostalAddress", addressLocality: evenement.lieuVille } }
              : {}),
          },
        }
      : {}),
  }));

  return (
    <main>
      {donneesStructurees.map((donnees, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(donnees) }}
        />
      ))}
      <h1>Événements à venir</h1>
      <SelecteurLangue cheminBase="/vitrine/evenements" langueActuelle={langue} />
      <ul>
        {liste.map((evenement) => (
          <li key={evenement.id}>
            <strong>{evenement.date}</strong> — {evenement.nom}
            {evenement.lieuNom && (
              <>
                {" "}
                ({evenement.lieuNom}
                {evenement.lieuVille ? `, ${evenement.lieuVille}` : ""})
              </>
            )}
          </li>
        ))}
      </ul>
      {liste.length === 0 && <p>Aucune date programmée pour l&apos;instant.</p>}
      <BadgeMidasErp />
      <PiedPageLegal />
    </main>
  );
}
