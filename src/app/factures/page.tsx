import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { factures, contacts } from "@/db/schema-metier";
import FactureListeActions from "./facture-liste-actions";

export const dynamic = "force-dynamic";

export default async function FacturesPage() {
  const liste = await db
    .select({
      id: factures.id,
      numero: factures.numero,
      statut: factures.statut,
      montantTtc: factures.montantTtc,
      dateEmission: factures.dateEmission,
      contactNom: contacts.nom,
    })
    .from(factures)
    .leftJoin(contacts, eq(factures.contactId, contacts.id))
    .orderBy(desc(factures.createdAt));

  return (
    <main>
      <h1>Factures</h1>
      <p>
        <Link href="/factures/nouveau">Nouvelle facture</Link>
        {" · "}
        <Link href="/factures/parametres">Paramètres de facturation</Link>
      </p>
      <FactureListeActions factures={liste} />
    </main>
  );
}
