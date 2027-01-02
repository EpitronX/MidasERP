import Link from "next/link";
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

  return (
    <main>
      <h1>Événements à venir</h1>
      <SelecteurLangue cheminBase="/vitrine/evenements" langueActuelle={langue} />
      <ul>
        {liste.map((evenement) => (
          <li key={evenement.id}>
            <Link
              href={
                langue
                  ? `/vitrine/evenements/${evenement.id}?lang=${langue.toLowerCase()}`
                  : `/vitrine/evenements/${evenement.id}`
              }
            >
              <strong>{evenement.date}</strong> — {evenement.nom}
              {evenement.lieuNom && (
                <>
                  {" "}
                  ({evenement.lieuNom}
                  {evenement.lieuVille ? `, ${evenement.lieuVille}` : ""})
                </>
              )}
            </Link>
          </li>
        ))}
      </ul>
      {liste.length === 0 && <p>Aucune date programmée pour l&apos;instant.</p>}
      <BadgeMidasErp />
      <PiedPageLegal />
    </main>
  );
}
