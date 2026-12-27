import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { contacts } from "@/db/schema-metier";
import ContactForm from "./contact-form";
import Chatter from "@/components/chatter/chatter";

export const dynamic = "force-dynamic";

export default async function ContactPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [contact] = await db
    .select()
    .from(contacts)
    .where(eq(contacts.id, id))
    .limit(1);

  if (!contact) {
    notFound();
  }

  return (
    <main>
      <h1>{contact.nom}</h1>
      <ContactForm contact={contact} />
      <Chatter entiteType="contact" entiteId={contact.id} />
    </main>
  );
}
