import { and, asc, desc, eq, gte, inArray, ne } from "drizzle-orm";
import { db } from "@/db";
import { evenements, pagesPubliques, pagesPubliquesTraductions } from "@/db/schema-metier";
import { estExpiree } from "@/lib/expiration-pages";
import { langueValide } from "@/lib/traduction";
import BadgeMidasErp from "@/components/badge-midaserp";
import "./widget.css";

export const dynamic = "force-dynamic";

// Encadré conçu pour être intégré en iframe dans le site existant d'un
// client (cf. CSS/en-têtes dédiés) : prochaines dates + dernières actus,
// en lecture seule, sans connexion. Langue choisie par qui intègre le
// widget via ?lang=xx dans l'URL de l'iframe (pas de sélecteur affiché,
// trop à l'étroit dans un encadré compact).
export default async function WidgetPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  const langue = langueValide((await searchParams).lang);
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

  const traductions = langue && actus.length > 0
    ? await db
        .select({ pagePubliqueId: pagesPubliquesTraductions.pagePubliqueId, titre: pagesPubliquesTraductions.titre })
        .from(pagesPubliquesTraductions)
        .where(
          and(
            inArray(
              pagesPubliquesTraductions.pagePubliqueId,
              actus.map((page) => page.id),
            ),
            eq(pagesPubliquesTraductions.langue, langue),
          ),
        )
    : [];
  const titresTraduits = new Map(
    traductions.map((traduction) => [traduction.pagePubliqueId, traduction.titre]),
  );

  return (
    <div className="widget">
      {prochainesDates.length > 0 && (
        <section>
          <h2>Prochaines dates</h2>
          <ul>
            {prochainesDates.map((evenement) => (
              <li key={evenement.id}>
                <strong>{evenement.date}</strong> · {evenement.nom}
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
                <a
                  href={langue ? `/vitrine/${page.id}?lang=${langue.toLowerCase()}` : `/vitrine/${page.id}`}
                  target="_blank"
                  rel="noopener"
                >
                  {titresTraduits.get(page.id) ?? page.titre}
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
