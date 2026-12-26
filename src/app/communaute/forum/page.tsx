import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { forumFilsCommunaute } from "@/db/schema";

export const dynamic = "force-dynamic";

export default async function ForumCommunautePage() {
  const fils = await db
    .select()
    .from(forumFilsCommunaute)
    .where(eq(forumFilsCommunaute.type, "general"))
    .orderBy(desc(forumFilsCommunaute.dernierMessageLe));

  return (
    <main>
      <h1>Forum de l&apos;espace communautaire</h1>
      <p>
        Discussion générale entre contributeurs. Pour discuter d&apos;une
        contribution précise, utilisez le lien « Discuter » sur sa fiche.
      </p>
      <p>
        <Link href="/communaute">Retour à l&apos;espace communautaire</Link>
        {" · "}
        <Link href="/communaute/forum/nouveau">Ouvrir un sujet</Link>
      </p>
      <table>
        <thead>
          <tr>
            <th>Sujet</th>
            <th>Dernier message</th>
          </tr>
        </thead>
        <tbody>
          {fils.map((fil) => (
            <tr key={fil.id}>
              <td>
                <Link href={`/communaute/forum/${fil.id}`}>{fil.titre}</Link>
              </td>
              <td>
                {new Date(fil.dernierMessageLe).toLocaleString("fr-FR")}
              </td>
            </tr>
          ))}
          {fils.length === 0 && (
            <tr>
              <td colSpan={2}>Aucun sujet pour l&apos;instant.</td>
            </tr>
          )}
        </tbody>
      </table>
    </main>
  );
}
