import { db } from "@/db";
import { and, desc, eq, lte } from "drizzle-orm";
import { devises, tauxChange } from "@/db/schema-metier";

// Multi-devises (D3) : le taux le plus récent dont dateEffet <= date donnée
// (jamais un taux futur) sert de référence pour une transaction saisie à
// cette date. Une fois utilisé, le taux est recopié (tauxApplique) sur la
// ligne paiements/mouvements : une correction ultérieure de taux_change
// (nouvelle ligne, dateEffet plus récente) ne modifie jamais rétroactivement
// une transaction déjà enregistrée.
export async function tauxApplicableA(
  deviseCode: string,
  date: string,
): Promise<{ id: string; taux: string } | null> {
  if (deviseCode === "EUR") return null; // Devise de référence, taux 1:1 implicite.

  const [ligne] = await db
    .select({ id: tauxChange.id, taux: tauxChange.taux })
    .from(tauxChange)
    .where(and(eq(tauxChange.deviseCode, deviseCode), lte(tauxChange.dateEffet, date)))
    .orderBy(desc(tauxChange.dateEffet), desc(tauxChange.createdAt))
    .limit(1);

  return ligne ?? null;
}

export async function listerDevisesActives() {
  return db.select().from(devises).where(eq(devises.active, true));
}
