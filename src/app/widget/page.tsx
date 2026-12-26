import { and, asc, desc, eq, gte, ne } from "drizzle-orm";
import { db } from "@/db";
import { evenements, pagesPubliques } from "@/db/schema-metier";
import { estExpiree } from "@/lib/expiration-pages";
import BadgeMidasErp from "@/components/badge-midaserp";
import "./widget.css";

export const dynamic = "force-dynamic";

// Encadré conçu pour être intégré en iframe dans le site existant d'un
// client (cf. CSS/en-têtes dédiés) : prochaines dates + dernières actus,
// en lecture seule, sans connexion.
export default async function WidgetPage() {
  const aujourdhui = new Date().toISOString().slice(0, 10);

  const prochainesDates = await db
    .select({ id: evenements.id, nom: evenements.nom, date: evenements.date })
    .from(evenements)
    .where(
      and(
        eq(evenements.archive, false),
        ne(evenements.statut, "annule"),
        gte(evenements.date, aujourdhui),
      ),
    )
    .orderBy(asc(evenements.date))
    .limit(5);

  const resultatsActus = await db
    .select({
      id: pagesPubliques.id,
      titre: pagesPubliques.titre,
      date: pagesPubliques.date,
      expireLe: pagesPubliques.expireLe,
    })
    .from(pagesPubliques)
    .where(eq(pagesPubliques.publie, true))
    .orderBy(desc(pagesPubliques.createdAt))
    .limit(3);
  const actus = resultatsActus.filter((page) => !estExpiree(page.expireLe));

  return (
    <div className="widget">
      {prochainesDates.length > 0 && (
        <section>
          <h2>Prochaines dates</h2>
          <ul>
            {prochainesDates.map((evenement) => (
              <li key={evenement.id}>
                <strong>{evenement.date}</strong> — {evenement.nom}
              </li>
            ))}
          </ul>
        </section>
      )}
      {actus.length > 0 && (
        <section>
          <h2>Actualités</h2>
          <ul>
            {actus.map((page) => (
              <li key={page.id}>
                <a href={`/vitrine/${page.id}`} target="_blank" rel="noopener">
                  {page.titre}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      {prochainesDates.length === 0 && actus.length === 0 && (
        <p>Rien de prévu pour l&apos;instant.</p>
      )}
      <BadgeMidasErp />
    </div>
  );
}
