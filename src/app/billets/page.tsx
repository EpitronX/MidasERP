import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { billets, evenements, contacts } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { Button, Panel } from "@/components/ui";
import { StatusPillBillet } from "./status-pill-billet";
import { BoutonRembourserBillet } from "./bouton-rembourser-billet";
import styles from "./billets.module.css";

export const dynamic = "force-dynamic";

export default async function BilletsPage() {
  // Garde de rôle (défense en profondeur, même principe que /documents) :
  // la MATRICE est deny-by-default. Placée AVANT toute requête.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "billets", "lecture")) {
    redirect("/");
  }

  const liste = await db
    .select({
      id: billets.id,
      prix: billets.prix,
      dateAchat: billets.dateAchat,
      source: billets.source,
      statut: billets.statut,
      stripeSessionId: billets.stripeSessionId,
      stripePaymentIntentId: billets.stripePaymentIntentId,
      evenementNom: evenements.nom,
      contactNom: contacts.nom,
    })
    .from(billets)
    .leftJoin(evenements, eq(billets.evenementId, evenements.id))
    .leftJoin(contacts, eq(billets.contactId, contacts.id))
    .orderBy(desc(billets.dateAchat));

  const peutEcrire = estAutorise(session.role as Role, "billets", "ecriture");

  return (
    <main>
      <h1>Billets</h1>
      <Panel
        cut
        title="Liste des billets"
        actions={
          <Button href="/billets/nouveau" variant="primary" size="sm">
            Nouveau billet
          </Button>
        }
      >
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Événement</th>
                <th>Contact</th>
                <th>Prix</th>
                <th>Source</th>
                <th>Statut</th>
                {peutEcrire && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {liste.map((billet) => {
                const remboursable =
                  billet.statut === "confirme" &&
                  (Boolean(billet.stripeSessionId) || Boolean(billet.stripePaymentIntentId));
                return (
                  <tr key={billet.id}>
                    <td>
                      <Link href={`/billets/${billet.id}`} className={styles.rowLink}>
                        {billet.evenementNom ?? "Événement supprimé"}
                      </Link>
                    </td>
                    <td>{billet.contactNom ?? "—"}</td>
                    <td data-openreplay-obscured>{billet.prix} €</td>
                    <td>{billet.source}</td>
                    <td>
                      <StatusPillBillet statut={billet.statut} />
                    </td>
                    {peutEcrire && (
                      <td>
                        {remboursable ? (
                          <BoutonRembourserBillet billetId={billet.id} />
                        ) : (
                          <span className={styles.empty}>—</span>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
              {liste.length === 0 && (
                <tr>
                  <td colSpan={peutEcrire ? 6 : 5} className={styles.empty}>Aucun billet pour le moment.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>
    </main>
  );
}
