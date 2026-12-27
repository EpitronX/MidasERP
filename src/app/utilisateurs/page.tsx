import Link from "next/link";
import { ne } from "drizzle-orm";
import { db } from "@/db";
import { utilisateurs } from "@/db/schema-metier";

export const dynamic = "force-dynamic";

export default async function UtilisateursPage() {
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
      <Link href="/utilisateurs/nouveau">Nouveau compte</Link>
      <table>
        <thead>
          <tr>
            <th scope="col">Nom</th>
            <th scope="col">E-mail</th>
            <th scope="col">Rôle</th>
            <th scope="col">Actif</th>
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
