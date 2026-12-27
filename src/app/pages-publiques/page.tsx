import Link from "next/link";
import { desc } from "drizzle-orm";
import { headers } from "next/headers";
import { db } from "@/db";
import { pagesPubliques } from "@/db/schema-metier";
import { estExpiree } from "@/lib/expiration-pages";

export const dynamic = "force-dynamic";

export default async function PagesPubliquesPage() {
  const liste = await db
    .select()
    .from(pagesPubliques)
    .orderBy(desc(pagesPubliques.createdAt));

  const enTetes = await headers();
  const origine = `https://${enTetes.get("host")}`;
  const codeIframe = `<iframe src="${origine}/widget" title="Actualités et prochaines dates" style="width:100%;max-width:400px;border:0" loading="lazy"></iframe>`;

  return (
    <main>
      <h1>Pages publiques</h1>
      <p>
        Visibles par vos visiteurs, sans connexion, sur{" "}
        <Link href="/vitrine">/vitrine</Link>.
      </p>
      <section>
        <h2>Encadré intégrable sur votre site existant</h2>
        <p>
          Vous avez déjà un site ? Collez ce code à l&apos;endroit voulu pour
          afficher vos prochaines dates et dernières actus :
        </p>
        <pre>
          <code>{codeIframe}</code>
        </pre>
        <p>
          Aperçu : <Link href="/widget">/widget</Link>
        </p>
      </section>
      <Link href="/pages-publiques/nouveau">Nouvelle page</Link>
      <table>
        <thead>
          <tr>
            <th scope="col">Titre</th>
            <th scope="col">Date</th>
            <th scope="col">Publiée</th>
            <th scope="col">Expire le</th>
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
