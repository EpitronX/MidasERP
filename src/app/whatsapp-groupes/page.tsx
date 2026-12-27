import Link from "next/link";
import { db } from "@/db";
import { whatsappGroupes } from "@/db/schema-metier";

export const dynamic = "force-dynamic";

export default async function WhatsappGroupesPage() {
  const liste = await db.select().from(whatsappGroupes);

  return (
    <main>
      <h1>Groupes WhatsApp</h1>
      <p>
        L&apos;ERP écrit dans ces groupes pour prévenir l&apos;équipe (réception
        seule, aucun envoi individuel). Un groupe sans identifiant est en
        attente de création côté WhatsApp Business.
      </p>
      <Link href="/whatsapp-groupes/nouveau">Nouveau groupe</Link>
      <table>
        <thead>
          <tr>
            <th scope="col">Nom</th>
            <th scope="col">Statut</th>
            <th scope="col">Actif</th>
          </tr>
        </thead>
        <tbody>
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
