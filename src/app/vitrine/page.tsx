import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { pagesPubliques } from "@/db/schema-metier";
import BadgeMidasErp from "@/components/badge-midaserp";
import { estExpiree } from "@/lib/expiration-pages";
import { portfolioActif } from "@/lib/vitrine-portfolio";

export const dynamic = "force-dynamic";

// Vitrine publique, sans connexion : annonces visibles par les visiteurs
// extérieurs sur le sous-domaine du client.
export default async function VitrinePage() {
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
  const portfolio = await portfolioActif();

  return (
    <main>
      <h1>Actualités</h1>
      {portfolio && (
        <p>
          <Link href="/vitrine/evenements">Événements à venir</Link>
          {" · "}
          <Link href="/vitrine/informations">Informations</Link>
        </p>
      )}
      <ul>
        {liste.map((page) => (
          <li key={page.id}>
            <Link href={`/vitrine/${page.id}`}>{page.titre}</Link>
            {page.date && <span> — {page.date}</span>}
          </li>
        ))}
      </ul>
      {liste.length === 0 && <p>Aucune actualité pour l&apos;instant.</p>}
      <BadgeMidasErp />
    </main>
  );
}
