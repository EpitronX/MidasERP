import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { pagesPubliques } from "@/db/schema-metier";
import PagePubliqueForm from "./page-publique-form";

export const dynamic = "force-dynamic";

export default async function PagePubliquePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [page] = await db
    .select()
    .from(pagesPubliques)
    .where(eq(pagesPubliques.id, id))
    .limit(1);

  if (!page) {
    notFound();
  }

  return (
    <main>
      <h1>{page.titre}</h1>
      <PagePubliqueForm page={page} />
    </main>
  );
}
