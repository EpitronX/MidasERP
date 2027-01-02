import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ne } from "drizzle-orm";
import { db } from "@/db";
import { utilisateurs } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { Button, Panel, StatusPill } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function UtilisateursPage() {
  // Garde de rôle (défense en profondeur, même principe que /pilotage) :
  // la MATRICE réserve la table `utilisateurs` à l'administrateur seul
  // (PII : e-mails, rôles). Placée AVANT toute requête DB — un rôle non
  // autorisé ne doit même pas recevoir la liste des comptes.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "utilisateurs", "lecture")) {
    redirect("/");
  }

  const peutEcrire = estAutorise(session.role as Role, "utilisateurs", "ecriture");

  const liste = await db
    .select({
      id: utilisateurs.id,
      nom: utilisateurs.nom,
      email: utilisateurs.email,
      role: utilisateurs.role,
      actif: utilisateurs.actif,
    })
    .from(utilisateurs)
    // Comptes "editeur" (équipe MIDAS) hors de cet écran, voir creer-editeur.ts.
    .where(ne(utilisateurs.role, "editeur"));

  return (
    <main>
      <h1>Utilisateurs</h1>
      <Panel
        cut
        title="Comptes"
        actions={
          peutEcrire ? (
            <Button href="/utilisateurs/nouveau" variant="ghost" size="sm">
              Nouveau compte
            </Button>
          ) : undefined
        }
      >
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead>
              <tr>
                <th>Nom</th>
                <th>E-mail</th>
                <th>Rôle</th>
                <th>Statut</th>
              </tr>
            </thead>
            <tbody>
              {liste.length === 0 && (
                <tr>
                  <td colSpan={4}>Aucun utilisateur pour le moment.</td>
                </tr>
              )}
              {liste.map((utilisateur) => (
                <tr key={utilisateur.id}>
                  <td>
                    <Link href={`/utilisateurs/${utilisateur.id}`}>
                      {utilisateur.nom}
                    </Link>
                  </td>
                  <td data-openreplay-hidden>{utilisateur.email}</td>
                  <td>{utilisateur.role}</td>
                  <td>
                    <StatusPill variant={utilisateur.actif ? "ok" : "bad"}>
                      {utilisateur.actif ? "Actif" : "Inactif"}
                    </StatusPill>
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
