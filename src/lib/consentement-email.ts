import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { consentements } from "@/db/schema-metier";

export const TYPE_CONSENTEMENT_EMAIL = "email_newsletter";

// Pure, testable : un nouvel enregistrement n'a de sens que si l'état de
// consentement change réellement (pas d'entrée à chaque enregistrement
// d'un contact si la case n'a pas bougé).
export function fautIlEnregistrerConsentement(
  dernierAccorde: boolean | null,
  nouveauAccorde: boolean,
): boolean {
  return dernierAccorde === null || dernierAccorde !== nouveauAccorde;
}

/**
 * Trace l'historique du consentement e-mail (RGPD-2) : une nouvelle ligne
 * dans `consentements` à chaque changement réel de l'accord du contact,
 * jamais de réécriture de l'historique existant.
 */
export async function enregistrerConsentementEmail(
  contactId: string,
  accorde: boolean,
): Promise<void> {
  const [dernier] = await db
    .select({ accorde: consentements.accorde })
    .from(consentements)
    .where(
      and(
        eq(consentements.contactId, contactId),
        eq(consentements.type, TYPE_CONSENTEMENT_EMAIL),
      ),
    )
    .orderBy(desc(consentements.date))
    .limit(1);

  if (!fautIlEnregistrerConsentement(dernier?.accorde ?? null, accorde)) {
    return;
  }

  await db.insert(consentements).values({
    contactId,
    type: TYPE_CONSENTEMENT_EMAIL,
    accorde,
  });
}
