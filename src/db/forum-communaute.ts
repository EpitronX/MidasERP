import { eq } from "drizzle-orm";
import { db } from "@/db";
import {
  contributionsCommunaute,
  forumFilsCommunaute,
} from "@/db/schema";

// Un fil de type "contribution" est créé à la demande, au premier accès,
// plutôt qu'au moment de la contribution elle-même (évite de créer des
// fils vides pour des contributions jamais consultées, et couvre aussi
// les contributions déjà existantes avant le forum).
export async function obtenirOuCreerFilContribution(contributionId: string) {
  const [existant] = await db
    .select()
    .from(forumFilsCommunaute)
    .where(eq(forumFilsCommunaute.contributionId, contributionId))
    .limit(1);
  if (existant) return existant;

  const [contribution] = await db
    .select({
      id: contributionsCommunaute.id,
      titre: contributionsCommunaute.titre,
      contributeurId: contributionsCommunaute.contributeurId,
    })
    .from(contributionsCommunaute)
    .where(eq(contributionsCommunaute.id, contributionId))
    .limit(1);
  if (!contribution) return null;

  try {
    const [cree] = await db
      .insert(forumFilsCommunaute)
      .values({
        type: "contribution",
        contributionId: contribution.id,
        contributeurId: contribution.contributeurId,
        titre: contribution.titre,
      })
      .returning();
    return cree;
  } catch {
    // Création concurrente : un autre accès a créé le fil entre-temps.
    const [concurrent] = await db
      .select()
      .from(forumFilsCommunaute)
      .where(eq(forumFilsCommunaute.contributionId, contributionId))
      .limit(1);
    return concurrent ?? null;
  }
}
