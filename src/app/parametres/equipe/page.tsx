import Link from "next/link";
import { ne } from "drizzle-orm";
import { db } from "@/db";
import { utilisateurs } from "@/db/schema-metier";

export const dynamic = "force-dynamic";

// Réutilise les données de /utilisateurs (gestion existante des comptes
// et des rôles) sans dupliquer l'écran : ce qui change ici est
// l'assemblage dans Paramètres, pas la logique RBAC (src/lib/autorisation.ts).
export default async function EquipePage() {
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
    <section aria-labelledby="equipe-titre">
      <h2 id="equipe-titre">Équipe & rôles</h2>
      <p>
        Gestion des comptes et de leurs droits (voir la matrice complète des
        droits par rôle dans la documentation). Un accès dédié en
        lecture/export pour l&apos;expert-comptable est en cours de cadrage
        dans un autre chantier ; il s&apos;ajoutera ici une fois le rôle
        défini, sans migration de rupture.
      </p>
      <Link href="/utilisateurs/nouveau">Inviter un nouveau compte</Link>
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
          {liste.length === 0 && (
            <tr>
              <td colSpan={4}>Aucun compte pour le moment.</td>
            </tr>
          )}
        </tbody>
      </table>
    </section>
  );
}
