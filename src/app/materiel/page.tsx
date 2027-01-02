import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { materiel } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { Panel } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function MaterielPage() {
  // Garde de rôle (défense en profondeur, même principe que /documents) :
  // la MATRICE est deny-by-default. Placée AVANT toute requête.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "materiel", "lecture")) {
    redirect("/");
  }

  const peutEcrire = estAutorise(session.role as Role, "materiel", "ecriture");

  const liste = await db.select().from(materiel);

  return (
    <main>
      <Panel
        cut
        title="Matériel"
        actions={
          peutEcrire ? <Link href="/materiel/nouveau">Nouveau matériel</Link> : undefined
        }
      >
        <table>
          <thead>
            <tr>
              <th>Nom</th>
              <th>État</th>
              <th>Localisation</th>
            </tr>
          </thead>
          <tbody>
            {liste.length === 0 && (
              <tr>
                <td colSpan={3}>Aucun matériel pour le moment.</td>
              </tr>
            )}
            {liste.map((item) => (
              <tr key={item.id}>
                <td>
                  <Link href={`/materiel/${item.id}`}>{item.nom}</Link>
                </td>
                <td>{item.etat}</td>
                <td>{item.localisation}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </main>
  );
}
