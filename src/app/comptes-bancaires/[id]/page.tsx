import { desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { comptesBancaires, soldesComptesBancaires } from "@/db/schema-metier";
import SoldeForm from "./solde-form";

export const dynamic = "force-dynamic";

export default async function CompteBancaireDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [compte] = await db
    .select()
    .from(comptesBancaires)
    .where(eq(comptesBancaires.id, id))
    .limit(1);

  if (!compte) notFound();

  const soldes = await db
    .select()
    .from(soldesComptesBancaires)
    .where(eq(soldesComptesBancaires.compteId, id))
    .orderBy(desc(soldesComptesBancaires.date));

  return (
    <main>
      <h1>{compte.nom}</h1>
      <h2>Relevés de solde</h2>
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Solde</th>
          </tr>
        </thead>
        <tbody>
          {soldes.map((s) => (
            <tr key={s.id}>
              <td>{s.date}</td>
              <td>{s.solde} €</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>Saisir un nouveau solde</h2>
      <SoldeForm compteId={id} />
    </main>
  );
}
