import Link from "next/link";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { pagesPubliques } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { estExpiree } from "@/lib/expiration-pages";
import { Button, Panel, StatusPill } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function PagesPubliquesPage() {
  // Garde de rôle (défense en profondeur) : les pages publiques pilotent le
  // contenu affiché sans connexion sur /vitrine et /widget. Placée AVANT
  // toute requête.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (
    !session ||
    !estAutorise(session.role as Role, "pagesPubliques", "lecture")
  ) {
    redirect("/");
  }

  const peutEcrire = estAutorise(session.role as Role, "pagesPubliques", "ecriture");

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
      <Panel cut title="Encadré intégrable sur votre site existant">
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
      </Panel>
      <div style={{ height: "1rem" }} />
      <Panel
        cut
        title="Liste des pages"
        actions={
          peutEcrire ? (
            <Button href="/pages-publiques/nouveau" variant="ghost" size="sm">
              Nouvelle page
            </Button>
          ) : undefined
        }
      >
        <div style={{ overflowX: "auto" }}>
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
              {liste.length === 0 && (
                <tr>
                  <td colSpan={4}>Aucune page publique pour le moment.</td>
                </tr>
              )}
              {liste.map((page) => (
                <tr key={page.id}>
                  <td>
                    <Link href={`/pages-publiques/${page.id}`}>{page.titre}</Link>
                  </td>
                  <td>{page.date ?? "—"}</td>
                  <td>
                    <StatusPill variant={page.publie ? "ok" : "annule"}>
                      {page.publie ? "Oui" : "Non"}
                    </StatusPill>
                  </td>
                  <td>
                    {page.expireLe
                      ? `${page.expireLe}${estExpiree(page.expireLe) ? " (expirée)" : ""}`
                      : "jamais"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </main>
  );
}
