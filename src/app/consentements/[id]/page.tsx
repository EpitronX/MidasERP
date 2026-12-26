import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { consentements, contacts } from "@/db/schema-metier";
import ConsentementForm from "../consentement-form";

export const dynamic = "force-dynamic";

export default async function ConsentementDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [consentement] = await db
    .select()
    .from(consentements)
    .where(eq(consentements.id, id))
    .limit(1);

  if (!consentement) {
    notFound();
  }

  const contactsDisponibles = await db
    .select({ id: contacts.id, nom: contacts.nom })
    .from(contacts);

  return (
    <main>
      <h1>Consentement</h1>
      <ConsentementForm
        consentement={consentement}
        contactsDisponibles={contactsDisponibles}
      />
    </main>
  );
}
