import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { whatsappGroupes } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function WhatsappGroupesPage() {
  // Garde de rôle (défense en profondeur) : identifiants de groupes d'un
  // service tiers externe. Placée AVANT toute requête DB.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (
    !session ||
    !estAutorise(session.role as Role, "whatsappGroupes", "lecture")
  ) {
    redirect("/");
  }

  const peutEcrire = estAutorise(
    session.role as Role,
    "whatsappGroupes",
    "ecriture",
  );

  const liste = await db.select().from(whatsappGroupes);

  return (
    <main>
      <h1>Groupes WhatsApp</h1>
      <p>
        L&apos;ERP écrit dans ces groupes pour prévenir l&apos;équipe (réception
        seule, aucun envoi individuel). Un groupe sans identifiant est en
        attente de création côté WhatsApp Business.
      </p>
      {peutEcrire && <Link href="/whatsapp-groupes/nouveau">Nouveau groupe</Link>}
      <table>
        <thead>
          <tr>
            <th>Nom</th>
            <th>Statut</th>
            <th>Actif</th>
          </tr>
        </thead>
        <tbody>
          {liste.length === 0 && (
            <tr>
              <td colSpan={3}>Aucun groupe WhatsApp pour le moment.</td>
            </tr>
          )}
          {liste.map((groupe) => (
            <tr key={groupe.id}>
              <td>
                <Link href={`/whatsapp-groupes/${groupe.id}`}>{groupe.nom}</Link>
              </td>
              <td>{groupe.groupeId ? "Connecté" : "En attente de création"}</td>
              <td>{groupe.actif ? "Oui" : "Non"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
