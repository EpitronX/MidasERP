import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { lieux } from "@/db/schema-metier";
import LieuForm from "./lieu-form";

export const dynamic = "force-dynamic";

export default async function LieuPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [lieu] = await db.select().from(lieux).where(eq(lieux.id, id)).limit(1);

  if (!lieu) {
    notFound();
  }

  return (
    <main>
      <h1>{lieu.nom}</h1>
      <LieuForm lieu={lieu} />
    </main>
  );
}
