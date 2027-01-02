import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { lieux } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function LieuxPage() {
  // Garde de rôle (défense en profondeur, même principe que /documents) :
  // la MATRICE est deny-by-default. Placée AVANT toute requête.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "lieux", "lecture")) {
    redirect("/");
  }

  const liste = await db.select().from(lieux);

  return (
    <main>
      <h1>Lieux</h1>
      <Link href="/lieux/nouveau">Nouveau lieu</Link>
      <table>
        <thead>
          <tr>
            <th>Nom</th>
            <th>Ville</th>
            <th>Capacité</th>
          </tr>
        </thead>
        <tbody>
          {liste.map((lieu) => (
            <tr key={lieu.id}>
              <td>
                <Link href={`/lieux/${lieu.id}`}>{lieu.nom}</Link>
              </td>
              <td>{lieu.ville}</td>
              <td>{lieu.capacite}</td>
            </tr>
          ))}
          {liste.length === 0 && (
            <tr>
              <td colSpan={3}>Aucun lieu pour le moment.</td>
            </tr>
          )}
        </tbody>
      </table>
    </main>
  );
}