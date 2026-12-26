import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { modules } from "@/db/schema";

export const dynamic = "force-dynamic";

// Catalogue public du store de modules, sans connexion.
export default async function StorePage() {
  const liste = await db
    .select({
      slug: modules.slug,
      nom: modules.nom,
      description: modules.description,
      categorie: modules.categorie,
      prixMensuelCentimes: modules.prixMensuelCentimes,
    })
    .from(modules)
    .where(eq(modules.statut, "approuve"))
    .orderBy(desc(modules.valideLe));

  return (
    <main>
      <h1>Store de modules</h1>
      <p>
        <Link href="/store/panier">Panier</Link>
        {" · "}
        <Link href="/store/proposer">Proposer un module</Link>
        {" · "}
        <Link href="/store/charte">Charte de publication</Link>
      </p>
      <ul>
        {liste.map((module_) => (
          <li key={module_.slug}>
            <Link href={`/store/${module_.slug}`}>{module_.nom}</Link>
            {module_.categorie && <span> — {module_.categorie}</span>}
            {" — "}
            <span>
              {module_.prixMensuelCentimes
                ? `${(module_.prixMensuelCentimes / 100).toFixed(2)} €/mois`
                : "Gratuit"}
            </span>
          </li>
        ))}
      </ul>
      {liste.length === 0 && <p>Aucun module disponible pour l&apos;instant.</p>}
    </main>
  );
}
