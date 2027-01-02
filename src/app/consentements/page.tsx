import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { consentements, contacts } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { Panel, StatusPill } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function ConsentementsPage() {
  // Garde de rôle (défense en profondeur, même principe que /pilotage) :
  // les consentements sont des PII (RGPD), la MATRICE est deny-by-default
  // (`mc`/`pilotage`/`artiste` n'ont aucun droit sur `consentements`).
  // Placée AVANT toute requête DB.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (
    !session ||
    !estAutorise(session.role as Role, "consentements", "lecture")
  ) {
    redirect("/");
  }

  const peutEcrire = estAutorise(
    session.role as Role,
    "consentements",
    "ecriture",
  );

  const liste = await db
    .select({
      id: consentements.id,
      type: consentements.type,
      accorde: consentements.accorde,
      date: consentements.date,
      contactNom: contacts.nom,
    })
    .from(consentements)
    .leftJoin(contacts, eq(consentements.contactId, contacts.id))
    .orderBy(desc(consentements.date));

  return (
    <main>
      <Panel
        cut
        title="Consentements"
        actions={
          peutEcrire ? <Link href="/consentements/nouveau">Nouveau consentement</Link> : undefined
        }
      >
        <table>
          <thead>
            <tr>
              <th>Contact</th>
              <th>Type</th>
              <th>Accordé</th>
            </tr>
          </thead>
          <tbody>
            {liste.length === 0 && (
              <tr>
                <td colSpan={3}>Aucun consentement pour le moment.</td>
              </tr>
            )}
            {liste.map((consentement) => (
              <tr key={consentement.id}>
                <td>
                  <Link href={`/consentements/${consentement.id}`}>
                    {consentement.contactNom ?? "Contact supprimé"}
                  </Link>
                </td>
                <td>{consentement.type}</td>
                <td>
                  <StatusPill variant={consentement.accorde ? "ok" : "bad"}>
                    {consentement.accorde ? "Oui" : "Non"}
                  </StatusPill>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </main>
  );
}
