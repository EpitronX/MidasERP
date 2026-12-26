import Link from "next/link";
import { ne } from "drizzle-orm";
import { db } from "@/db";
import { utilisateurs } from "@/db/schema-metier";

export const dynamic = "force-dynamic";

export default async function UtilisateursPage() {
  // Un compte "editeur" (équipe MIDAS) n'est jamais exposé via cet écran
  // client : voir src/db/creer-editeur.ts.
  const liste = await db
    .select({
      id: utilisateurs.id,
      nom: utilisateurs.nom,
      email: utilisateurs.email,
      role: utilisateurs.role,
      actif: utilisateurs.actif,
    })
    .from(utilisateurs)
    .where(ne(utilisateurs.role, "editeur"));

  return (
    <main>
      <h1>Utilisateurs</h1>
      <Link href="/utilisateurs/nouveau">Nouveau compte</Link>
      <table>
        <thead>
          <tr>
            <th>Nom</th>
            <th>E-mail</th>
            <th>Rôle</th>
            <th>Actif</th>
          </tr>
        </thead>
        <tbody>
          {liste.map((utilisateur) => (
            <tr key={utilisateur.id}>
              <td>
                <Link href={`/utilisateurs/${utilisateur.id}`}>
                  {utilisateur.nom}
                </Link>
              </td>
              <td>{utilisateur.email}</td>
              <td>{utilisateur.role}</td>
              <td>{utilisateur.actif ? "Oui" : "Non"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
