import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { cotisations, adherents, contacts } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { Button, Panel } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function CotisationsPage() {
  // Garde de rôle (défense en profondeur, même principe que /pilotage) :
  // la MATRICE est deny-by-default ; placée AVANT toute requête DB.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "cotisations", "lecture")) {
    redirect("/");
  }

  const peutEcrire = estAutorise(session.role as Role, "cotisations", "ecriture");

  const liste = await db
    .select({
      id: cotisations.id,
      annee: cotisations.annee,
      montant: cotisations.montant,
      datePaiement: cotisations.datePaiement,
      contactNom: contacts.nom,
    })
    .from(cotisations)
    .leftJoin(adherents, eq(cotisations.adherentId, adherents.id))
    .leftJoin(contacts, eq(adherents.contactId, contacts.id));

  return (
    <main>
      <Panel
        cut
        title="Cotisations"
        actions={
          peutEcrire ? (
            <Button href="/cotisations/nouveau" variant="ghost" size="sm">
              Nouvelle cotisation
            </Button>
          ) : undefined
        }
      >
        <table>
          <thead>
            <tr>
              <th>Adhérent</th>
              <th>Année</th>
              <th>Montant</th>
            </tr>
          </thead>
          <tbody>
            {liste.length === 0 && (
              <tr>
                <td colSpan={3}>Aucune cotisation pour le moment.</td>
              </tr>
            )}
            {liste.map((cotisation) => (
              <tr key={cotisation.id}>
                <td>
                  <Link href={`/cotisations/${cotisation.id}`}>
                    {cotisation.contactNom ?? "Adhérent supprimé"}
                  </Link>
                </td>
                <td>{cotisation.annee}</td>
                <td data-openreplay-obscured>{cotisation.montant} €</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </main>
  );
}
