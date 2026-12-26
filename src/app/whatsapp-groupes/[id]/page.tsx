import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { whatsappGroupes } from "@/db/schema-metier";
import GroupeWhatsappForm from "./groupe-whatsapp-form";

export const dynamic = "force-dynamic";

export default async function GroupeWhatsappPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [groupe] = await db
    .select()
    .from(whatsappGroupes)
    .where(eq(whatsappGroupes.id, id))
    .limit(1);

  if (!groupe) {
    notFound();
  }

  return (
    <main>
      <h1>{groupe.nom}</h1>
      <GroupeWhatsappForm groupe={groupe} />
    </main>
  );
}
