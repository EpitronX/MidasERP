import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { budget } from "@/db/schema-metier";
import BudgetForm from "../budget-form";

export const dynamic = "force-dynamic";

export default async function BudgetDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [ligne] = await db
    .select()
    .from(budget)
    .where(eq(budget.id, id))
    .limit(1);

  if (!ligne) {
    notFound();
  }

  return (
    <main>
      <h1>{ligne.poste}</h1>
      <BudgetForm ligne={ligne} />
    </main>
  );
}
