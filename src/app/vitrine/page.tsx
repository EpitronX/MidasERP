import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { pagesPubliques } from "@/db/schema-metier";
import BadgeMidasErp from "@/components/badge-midaserp";

export const dynamic = "force-dynamic";

// Vitrine publique, sans connexion : annonces visibles par les visiteurs
// extérieurs sur le sous-domaine du client.
export default async function VitrinePage() {
  const liste = await db
    .select({
      id: pagesPubliques.id,
      titre: pagesPubliques.titre,
      date: pagesPubliques.date,
    })
    .from(pagesPubliques)
    .where(eq(pagesPubliques.publie, true))
    .orderBy(desc(pagesPubliques.date));

  return (
    <main>
      <h1>Actualités</h1>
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
