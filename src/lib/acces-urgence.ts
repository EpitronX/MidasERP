// Protocole de continuité & contact de confiance (accès d'urgence).
//
// Le rôle délégué n'est appliqué à la session d'un contact de confiance
// qu'au moment de sa connexion (voir POST /api/auth/login, qui appelle
// roleEffectifPour) : un accès qui s'active pendant qu'il est déjà connecté
// ne prend effet qu'à sa prochaine connexion. Choix volontaire pour rester
// additif : aucune des routes existantes (vérifierDroit, synchrone) n'a
// besoin d'être modifiée pour tenir compte de cet accès délégué.
import { and, eq, gte, isNull, lte, or } from "drizzle-orm";
import { db } from "@/db";
import {
  contactsConfiance,
  demandesAccesUrgence,
  roleEnum,
} from "@/db/schema-metier";

const FIN_ACCES_DELEGUE_JOURS = 30;

export async function declencherDemandeAccesUrgence(contactConfianceId: string) {
  const [contact] = await db
    .select()
    .from(contactsConfiance)
    .where(
      and(
        eq(contactsConfiance.id, contactConfianceId),
        eq(contactsConfiance.actif, true),
      ),
    )
    .limit(1);

  if (!contact) return null;

  const maintenant = new Date();
  const expireCarenceLe = new Date(
    maintenant.getTime() + contact.delaiCarenceHeures * 60 * 60 * 1000,
  );

  const [demande] = await db
    .insert(demandesAccesUrgence)
    .values({
      contactConfianceId,
      delaiCarenceHeures: contact.delaiCarenceHeures,
      expireCarenceLe,
    })
    .returning();

  return demande;
}

export async function opposerDemandeAccesUrgence(demandeId: string) {
  const [mise_a_jour] = await db
    .update(demandesAccesUrgence)
    .set({ statut: "opposee", opposeeLe: new Date() })
    .where(
      and(
        eq(demandesAccesUrgence.id, demandeId),
        eq(demandesAccesUrgence.statut, "en_attente"),
      ),
    )
    .returning();

  return mise_a_jour ?? null;
}

export async function revoquerAccesUrgence(demandeId: string) {
  const [mise_a_jour] = await db
    .update(demandesAccesUrgence)
    .set({ statut: "revoquee", revoqueeLe: new Date() })
    .where(
      and(
        eq(demandesAccesUrgence.id, demandeId),
        or(
          eq(demandesAccesUrgence.statut, "en_attente"),
          eq(demandesAccesUrgence.statut, "active"),
        ),
      ),
    )
    .returning();

  return mise_a_jour ?? null;
}

// Appelé par le script planifié (src/scripts/traiter-acces-urgence.ts) :
// active toute demande dont le délai de carence est passé sans opposition,
// et referme tout accès délégué dont la durée maximale est dépassée.
export async function traiterDemandesAccesUrgence() {
  const maintenant = new Date();

  const activees = await db
    .update(demandesAccesUrgence)
    .set({
      statut: "active",
      activeeLe: maintenant,
      finLe: new Date(
        maintenant.getTime() + FIN_ACCES_DELEGUE_JOURS * 24 * 60 * 60 * 1000,
      ),
    })
    .where(
      and(
        eq(demandesAccesUrgence.statut, "en_attente"),
        lte(demandesAccesUrgence.expireCarenceLe, maintenant),
      ),
    )
    .returning();

  const expirees = await db
    .update(demandesAccesUrgence)
    .set({ statut: "expiree" })
    .where(
      and(
        eq(demandesAccesUrgence.statut, "active"),
        lte(demandesAccesUrgence.finLe, maintenant),
      ),
    )
    .returning();

  return { activees: activees.length, expirees: expirees.length };
}

// Rôle à utiliser pour la session d'un utilisateur donné, compte tenu d'un
// éventuel accès délégué actif où il est le contact de confiance. Ne
// rétrograde jamais un administrateur, et ignore un accès dont la durée
// maximale est déjà dépassée (traiterDemandesAccesUrgence le referme de
// toute façon de façon asynchrone, mais ce garde-fou évite toute fenêtre).
export async function roleEffectifPour(
  utilisateurId: string,
  roleHabituel: (typeof roleEnum.enumValues)[number],
): Promise<(typeof roleEnum.enumValues)[number]> {
  if (roleHabituel === "administrateur") return roleHabituel;

  const maintenant = new Date();
  const [acces] = await db
    .select({ roleDelegue: demandesAccesUrgence.roleDelegue })
    .from(demandesAccesUrgence)
    .innerJoin(
      contactsConfiance,
      eq(demandesAccesUrgence.contactConfianceId, contactsConfiance.id),
    )
    .where(
      and(
        eq(contactsConfiance.contactUtilisateurId, utilisateurId),
        eq(demandesAccesUrgence.statut, "active"),
        or(
          isNull(demandesAccesUrgence.finLe),
          gte(demandesAccesUrgence.finLe, maintenant),
        ),
      ),
    )
    .limit(1);

  return acces?.roleDelegue ?? roleHabituel;
}
