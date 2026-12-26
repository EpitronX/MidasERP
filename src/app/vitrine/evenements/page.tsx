import { notFound } from "next/navigation";
import { and, asc, eq, gte, ne } from "drizzle-orm";
import { db } from "@/db";
import { evenements, lieux } from "@/db/schema-metier";
import { portfolioActif } from "@/lib/vitrine-portfolio";
import BadgeMidasErp from "@/components/badge-midaserp";

export const dynamic = "force-dynamic";

// Option payante (portfolio vitrine) : événements à venir, publics et
// sans connexion. Jamais les événements annulés ou archivés, jamais les
// champs internes (budget, artistes...).
export default async function VitrineEvenementsPage() {
  if (!(await portfolioActif())) {
    notFound();
  }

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
    </main>
  );
}
