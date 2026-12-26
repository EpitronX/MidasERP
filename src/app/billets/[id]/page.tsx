import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { billets, evenements, contacts } from "@/db/schema-metier";
import BilletForm from "../billet-form";

export const dynamic = "force-dynamic";

export default async function BilletPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [billet] = await db
    .select()
    .from(billets)
    .where(eq(billets.id, id))
    .limit(1);

  if (!billet) {
    notFound();
  }

  const [evenementsDisponibles, contactsDisponibles] = await Promise.all([
    db.select({ id: evenements.id, nom: evenements.nom }).from(evenements),
    db.select({ id: contacts.id, nom: contacts.nom }).from(contacts),
  ]);

  return (
    <main>
      <h1>Billet</h1>
      <BilletForm
        billet={billet}
        evenementsDisponibles={evenementsDisponibles}
        contactsDisponibles={contactsDisponibles}
      />
    </main>
  );
}
