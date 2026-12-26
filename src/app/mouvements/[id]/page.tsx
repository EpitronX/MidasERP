import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { mouvements } from "@/db/schema-metier";
import MouvementForm from "../mouvement-form";

export const dynamic = "force-dynamic";

export default async function MouvementDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [mouvement] = await db
    .select()
    .from(mouvements)
    .where(eq(mouvements.id, id))
    .limit(1);

  if (!mouvement) {
    notFound();
  }

  return (
    <main>
      <h1>Mouvement du {mouvement.date}</h1>
      <MouvementForm mouvement={mouvement} />
    </main>
  );
}
