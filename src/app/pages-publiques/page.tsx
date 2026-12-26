import Link from "next/link";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { pagesPubliques } from "@/db/schema-metier";
import { estExpiree } from "@/lib/expiration-pages";

export const dynamic = "force-dynamic";

export default async function PagesPubliquesPage() {
  const liste = await db
    .select()
    .from(pagesPubliques)
    .orderBy(desc(pagesPubliques.createdAt));

  return (
    <main>
      <h1>Pages publiques</h1>
      <p>
        Visibles par vos visiteurs, sans connexion, sur{" "}
        <Link href="/vitrine">/vitrine</Link>.
      </p>
      <Link href="/pages-publiques/nouveau">Nouvelle page</Link>
      <table>
        <thead>
          <tr>
            <th>Titre</th>
            <th>Date</th>
            <th>Publiée</th>
            <th>Expire le</th>
          </tr>
        </thead>
        <tbody>
          {liste.map((page) => (
            <tr key={page.id}>
              <td>
                <Link href={`/pages-publiques/${page.id}`}>{page.titre}</Link>
              </td>
              <td>{page.date ?? "—"}</td>
              <td>{page.publie ? "Oui" : "Non"}</td>
              <td>
                {page.expireLe
                  ? `${page.expireLe}${estExpiree(page.expireLe) ? " (expirée)" : ""}`
                  : "jamais"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
