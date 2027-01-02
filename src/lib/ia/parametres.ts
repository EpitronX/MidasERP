// Commutateur d'activation du copilote IA, une ligne par conteneur (voir
// commentaire sur parametresIa dans src/db/schema-metier.ts). Créée à la
// demande avec actif=true par défaut, jamais en double.
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { parametresIa } from "@/db/schema-metier";

export async function copiloteIaEstActif(): Promise<boolean> {
  const [ligne] = await db.select().from(parametresIa).limit(1);
  return ligne ? ligne.actif : true;
}

export async function definirActivationCopiloteIa(
  actif: boolean,
  utilisateurId: string,
): Promise<void> {
  const [existant] = await db.select().from(parametresIa).limit(1);

  if (existant) {
    await db
      .update(parametresIa)
      .set({ actif, misAJourLe: new Date(), misAJourParId: utilisateurId })
      .where(eq(parametresIa.id, existant.id));
    return;
  }

  await db.insert(parametresIa).values({
    actif,
    misAJourParId: utilisateurId,
  });
}
