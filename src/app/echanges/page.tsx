import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { echanges, contacts } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { Panel } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function EchangesPage() {
  // Garde de rôle (défense en profondeur, même principe que /documents) :
  // la MATRICE est deny-by-default, seuls administrateur/gestionnaire ont
  // `lecture` sur `echanges` (PII contacts en jointure). Placée AVANT
  // toute requête DB.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "echanges", "lecture")) {
    redirect("/");
  }

  const peutEcrire = estAutorise(session.role as Role, "echanges", "ecriture");

  const liste = await db
    .select({
      id: echanges.id,
      date: echanges.date,
      canal: echanges.canal,
      resume: echanges.resume,
      contactNom: contacts.nom,
    })
    .from(echanges)
    .leftJoin(contacts, eq(echanges.contactId, contacts.id))
    .orderBy(desc(echanges.date));

  return (
    <main>
      <Panel
        cut
        title="Échanges"
        actions={
          peutEcrire ? <Link href="/echanges/nouveau">Nouvel échange</Link> : undefined
        }
      >
        <table>
          <thead>
            <tr>
              <th>Contact</th>
              <th>Canal</th>
              <th>Résumé</th>
            </tr>
          </thead>
          <tbody>
            {liste.length === 0 && (
              <tr>
                <td colSpan={3}>Aucun échange pour le moment.</td>
              </tr>
            )}
            {liste.map((echange) => (
              <tr key={echange.id}>
                <td>
                  <Link href={`/echanges/${echange.id}`}>
                    {echange.contactNom ?? "Contact supprimé"}
                  </Link>
                </td>
                <td>{echange.canal}</td>
                <td>{echange.resume}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </main>
  );
}
