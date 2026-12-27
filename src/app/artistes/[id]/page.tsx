import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { artistes } from "@/db/schema-metier";
import ArtisteForm from "./artiste-form";
import Chatter from "@/components/chatter/chatter";

export const dynamic = "force-dynamic";

export default async function ArtistePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [artiste] = await db
    .select()
    .from(artistes)
    .where(eq(artistes.id, id))
    .limit(1);

  if (!artiste) {
    notFound();
  }

  return (
    <main>
      <h1>{artiste.nom}</h1>
      <ArtisteForm artiste={artiste} />
      <Chatter entiteType="artiste" entiteId={artiste.id} />
    </main>
  );
}
