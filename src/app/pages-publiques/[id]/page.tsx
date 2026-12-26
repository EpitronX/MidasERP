import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { pagesPubliques } from "@/db/schema-metier";
import PagePubliqueForm from "./page-publique-form";

export const dynamic = "force-dynamic";

export default async function PagePubliquePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ renouvellement?: string }>;
}) {
  const { id } = await params;
  const { renouvellement } = await searchParams;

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
      {renouvellement === "en_cours" && (
        <p>
          Paiement reçu : la page sera prolongée sous quelques instants
          (confirmation en cours de traitement).
        </p>
      )}
      {renouvellement === "annule" && <p>Renouvellement annulé.</p>}
      <PagePubliqueForm page={page} />
    </main>
  );
}
