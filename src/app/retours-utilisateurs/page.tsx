import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { demandesAmelioration, utilisateurs } from "@/db/schema-metier";
import { verifierJetonSession } from "@/lib/auth";
import { Panel } from "@/components/ui";

export const dynamic = "force-dynamic";

// Réservé au rôle "editeur" (équipe MIDAS), voir MATRICE dans
// src/lib/autorisation.ts : la barre de navigation masque déjà le lien
// pour les autres rôles, vérifié ici aussi en défense en profondeur
// (même logique que src/app/erreurs/page.tsx).
export default async function RetoursUtilisateursPage() {
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || session.role !== "editeur") {
    redirect("/");
  }

  const liste = await db
    .select({
      id: demandesAmelioration.id,
      titre: demandesAmelioration.titre,
      description: demandesAmelioration.description,
      origine: demandesAmelioration.origine,
      statut: demandesAmelioration.statut,
      page: demandesAmelioration.page,
      horodatage: demandesAmelioration.horodatage,
      utilisateurNom: utilisateurs.nom,
      utilisateurEmail: utilisateurs.email,
      utilisateurRole: utilisateurs.role,
    })
    .from(demandesAmelioration)
    .leftJoin(
      utilisateurs,
      eq(demandesAmelioration.utilisateurId, utilisateurs.id),
    )
    .orderBy(desc(demandesAmelioration.horodatage))
    .limit(500);

  return (
    <main>
      <Panel cut title="Retours utilisateurs">
        <p>
          Réservé à l&apos;équipe MIDAS. Les 500 derniers retours envoyés
          depuis le bouton de feedback de l&apos;interface, ou reçus par
          l&apos;API publique.
        </p>
        <table>
          <thead>
            <tr>
              <th>Horodatage</th>
              <th>Statut</th>
              <th>Origine</th>
              <th>Page</th>
              <th>Utilisateur</th>
              <th>Message</th>
            </tr>
          </thead>
          <tbody>
            {liste.length === 0 && (
              <tr>
                <td colSpan={6}>Aucun retour utilisateur pour le moment.</td>
              </tr>
            )}
            {liste.map((ligne) => (
              <tr key={ligne.id}>
                <td>{new Date(ligne.horodatage).toLocaleString("fr-FR")}</td>
                <td>{ligne.statut}</td>
                <td>{ligne.origine}</td>
                <td>{ligne.page ?? "—"}</td>
                <td>
                  {ligne.utilisateurNom
                    ? `${ligne.utilisateurNom} (${ligne.utilisateurRole ?? "—"})`
                    : "—"}
                </td>
                <td>{ligne.description ?? ligne.titre}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </main>
  );
}
