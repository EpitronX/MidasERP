import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { artistes } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { Button, Panel } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function ArtistesPage() {
  // Garde de rôle (défense en profondeur, même principe que /documents) :
  // la MATRICE est deny-by-default, seuls administrateur/gestionnaire ont
  // `lecture` sur `artistes` (PII). Placée AVANT toute requête DB.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "artistes", "lecture")) {
    redirect("/");
  }

  const peutEcrire = estAutorise(session.role as Role, "artistes", "ecriture");

  const liste = await db.select().from(artistes);

  return (
    <main>
      <Panel
        cut
        title="Artistes"
        actions={
          peutEcrire ? (
            <Button href="/artistes/nouveau" variant="ghost" size="sm">
              Nouvel artiste
            </Button>
          ) : undefined
        }
      >
        <table>
          <thead>
            <tr>
              <th>Nom</th>
              <th>Statut social</th>
            </tr>
          </thead>
          <tbody>
            {liste.length === 0 && (
              <tr>
                <td colSpan={2}>Aucun artiste pour le moment.</td>
              </tr>
            )}
            {liste.map((artiste) => (
              <tr key={artiste.id}>
                <td>
                  <Link href={`/artistes/${artiste.id}`}>{artiste.nom}</Link>
                </td>
                <td>{artiste.statutSocial}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </main>
  );
}
