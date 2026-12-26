import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { contributionsCommunaute } from "@/db/schema";

export const dynamic = "force-dynamic";

const LIBELLES_TYPE: Record<string, string> = {
  module: "Module",
  questionnaire: "Questionnaire",
};

export default async function CommunautePage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const { type } = await searchParams;

  const conditions = [eq(contributionsCommunaute.statut, "publie")];
  if (type === "module" || type === "questionnaire") {
    conditions.push(eq(contributionsCommunaute.type, type));
  }

  const liste = await db
    .select()
    .from(contributionsCommunaute)
    .where(and(...conditions))
    .orderBy(desc(contributionsCommunaute.publieLe));

  return (
    <main>
      <h1>Espace communautaire</h1>
      <p>
        Modules et questionnaires partagés par des clients ou des
        développeurs tiers de la plateforme MIDAS ERP.
      </p>
      <p>
        <strong>À savoir avant d&apos;utiliser une contribution :</strong> ceci
        n&apos;est qu&apos;une fiche de présentation avec un lien vers la
        ressource réelle. Rien ne s&apos;active automatiquement chez vous :
        toute installation nécessite une validation explicite de votre part
        (voir store.midaserp).
      </p>
      <nav>
        <Link href="/communaute">Tout</Link>{" | "}
        <Link href="/communaute?type=module">Modules</Link>{" | "}
        <Link href="/communaute?type=questionnaire">Questionnaires</Link>
      </nav>
      <p>
        <Link href="/communaute/nouveau">Partager une contribution</Link>
        {" · "}
        <Link href="/communaute/mes-contributions">Mes contributions</Link>
        {" · "}
        <Link href="/communaute/forum">Forum</Link>
        {" · "}
        <Link href="/communaute/connexion">Connexion</Link>
      </p>
      <table>
        <thead>
          <tr>
            <th>Titre</th>
            <th>Type</th>
            <th>Version</th>
            <th>Vues</th>
            <th>Publié le</th>
          </tr>
        </thead>
        <tbody>
          {liste.map((contribution) => (
            <tr key={contribution.id}>
              <td>
                <Link href={`/communaute/${contribution.id}`}>
                  {contribution.titre}
                </Link>
              </td>
              <td>{LIBELLES_TYPE[contribution.type] ?? contribution.type}</td>
              <td>{contribution.version ?? "—"}</td>
              <td>{contribution.vues}</td>
              <td>
                {contribution.publieLe
                  ? new Date(contribution.publieLe).toLocaleDateString("fr-FR")
                  : "—"}
              </td>
            </tr>
          ))}
          {liste.length === 0 && (
            <tr>
              <td colSpan={5}>Aucune contribution publiée pour l&apos;instant.</td>
            </tr>
          )}
        </tbody>
      </table>
    </main>
  );
}
