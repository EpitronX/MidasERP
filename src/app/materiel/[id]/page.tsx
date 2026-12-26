import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { materiel } from "@/db/schema-metier";
import MaterielForm from "../materiel-form";

export const dynamic = "force-dynamic";

export default async function MaterielDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [item] = await db
    .select()
    .from(materiel)
    .where(eq(materiel.id, id))
    .limit(1);

  if (!item) {
    notFound();
  }

  return (
    <main>
      <h1>{item.nom}</h1>
      <MaterielForm item={item} />
    </main>
  );
}
