import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { erreursApplication, utilisateurs } from "@/db/schema-metier";
import { verifierJetonSession } from "@/lib/auth";
import { Panel } from "@/components/ui";

export const dynamic = "force-dynamic";

// Réservé au rôle "editeur" (équipe MIDAS), jamais aux clients : la barre
// de navigation masque déjà le lien pour les autres rôles (MATRICE dans
// src/lib/autorisation.ts), mais on vérifie aussi ici, en défense en
// profondeur, qu'un accès direct à l'URL reste bloqué.
export default async function ErreursPage() {
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || session.role !== "editeur") {
    redirect("/");
  }

  const liste = await db
    .select({
      id: erreursApplication.id,
      type: erreursApplication.type,
      message: erreursApplication.message,
      pile: erreursApplication.pile,
      route: erreursApplication.route,
      methode: erreursApplication.methode,
      horodatage: erreursApplication.horodatage,
      utilisateurNom: utilisateurs.nom,
      utilisateurEmail: utilisateurs.email,
    })
    .from(erreursApplication)
    .leftJoin(utilisateurs, eq(erreursApplication.utilisateurId, utilisateurs.id))
    .orderBy(desc(erreursApplication.horodatage))
    .limit(500);

  return (
    <main>
      <Panel cut title="Erreurs applicatives">
        <p>
          Réservé à l&apos;équipe MIDAS. Les 500 dernières erreurs (serveur et
          client) remontées par ce déploiement.
        </p>
        <table>
          <thead>
            <tr>
              <th>Horodatage</th>
              <th>Type</th>
              <th>Message</th>
              <th>Route</th>
              <th>Méthode</th>
              <th>Utilisateur</th>
              <th>Pile d&apos;appel</th>
            </tr>
          </thead>
          <tbody>
            {liste.length === 0 && (
              <tr>
                <td colSpan={7}>Aucune erreur pour le moment.</td>
              </tr>
            )}
            {liste.map((ligne) => (
              <tr key={ligne.id}>
                <td>{new Date(ligne.horodatage).toLocaleString("fr-FR")}</td>
                <td>{ligne.type}</td>
                <td>{ligne.message}</td>
                <td>{ligne.route ?? "—"}</td>
                <td>{ligne.methode ?? "—"}</td>
                <td>
                  {ligne.utilisateurNom
                    ? `${ligne.utilisateurNom} (${ligne.utilisateurEmail})`
                    : "—"}
                </td>
                <td>
                  {ligne.pile ? (
                    <details>
                      <summary>Voir</summary>
                      <pre>{ligne.pile}</pre>
                    </details>
                  ) : (
                    "—"
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </main>
  );
}
