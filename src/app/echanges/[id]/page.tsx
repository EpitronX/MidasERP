import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { echanges, contacts } from "@/db/schema-metier";
import EchangeForm from "../echange-form";

export const dynamic = "force-dynamic";

export default async function EchangeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [echange] = await db
    .select()
    .from(echanges)
    .where(eq(echanges.id, id))
    .limit(1);

  if (!echange) {
    notFound();
  }

  const contactsDisponibles = await db
    .select({ id: contacts.id, nom: contacts.nom })
    .from(contacts);

  return (
    <main>
      <h1>Échange</h1>
      <EchangeForm echange={echange} contactsDisponibles={contactsDisponibles} />
    </main>
  );
}
