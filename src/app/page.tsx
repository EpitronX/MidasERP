import { and, count, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import { adherents, echeances, evenements } from "@/db/schema-metier";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const aujourdhui = new Date().toISOString().slice(0, 10);

  const [{ valeur: evenementsAVenir }] = await db
    .select({ valeur: count() })
    .from(evenements)
    .where(
      and(
        gte(evenements.date, aujourdhui),
        eq(evenements.archive, false),
      ),
    );

  const [{ valeur: adherentsActifs }] = await db
    .select({ valeur: count() })
    .from(adherents);

  const [{ valeur: echeancesEnAlerte }] = await db
    .select({ valeur: count() })
    .from(echeances)
    .where(eq(echeances.alerte, true));

  return (
    <main>
      <h1>MIDAS ERP</h1>
      <p>
        Plateforme de gestion pour MIDAS (spectacle vivant, Strasbourg).
        Utilisez le menu ci-dessus pour accéder aux événements, lieux,
        artistes, contacts, billets et à la gestion financière.
      </p>

      <div className="grille-stats">
        <div className="tuile-stat">
          <div className="tuile-stat__valeur">{evenementsAVenir}</div>
          <div className="tuile-stat__libelle">Événements à venir</div>
        </div>
        <div className="tuile-stat">
          <div className="tuile-stat__valeur">{adherentsActifs}</div>
          <div className="tuile-stat__libelle">Adhérents</div>
        </div>
        <div
          className={`tuile-stat${echeancesEnAlerte > 0 ? " tuile-stat--alerte" : ""}`}
        >
          <div className="tuile-stat__valeur">{echeancesEnAlerte}</div>
          <div className="tuile-stat__libelle">Échéances en alerte</div>
        </div>
      </div>
    </main>
  );
}
