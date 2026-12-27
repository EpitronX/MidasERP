// Moteur de prospection multicanal : thread "Connecter mail/Insta/WhatsApp
// pour prospection", 27/12/2026 (D1 à D5).
//
// Règle centrale (D2/D3, vérifiée sur developers.facebook.com le
// 27/12/2026) : seul le canal e-mail peut être relancé automatiquement
// sans limite imposée par la plateforme. Instagram et WhatsApp interdisent
// d'écrire à nouveau à quelqu'un qui n'a pas répondu au premier message :
// une relance due sur ces canaux n'est donc jamais envoyée automatiquement,
// elle passe au statut "relance_bloquee" et prévient l'équipe (D5).

import { and, eq, lte, isNotNull } from "drizzle-orm";
import { db } from "@/db";
import {
  campagnesProspection,
  messagesProspection,
  type prospectionCanalEnum,
} from "@/db/schema-metier";
import { notifierGroupesWhatsapp } from "@/lib/whatsapp";
import { envoyerRelanceEmail } from "@/lib/email-prospection";

export type CanalProspection = (typeof prospectionCanalEnum.enumValues)[number];

const MILLISECONDES_PAR_JOUR = 24 * 60 * 60 * 1000;

export function calculerDateRelance(depuis: Date, delaiJours: number): Date {
  return new Date(depuis.getTime() + delaiJours * MILLISECONDES_PAR_JOUR);
}

// Seul l'e-mail n'a pas de contrainte de fenêtre de réponse côté
// plateforme (D1). Instagram et WhatsApp l'interdisent tant que le
// contact n'a pas répondu (D2/D3).
export function canalAutoriseRelanceAutomatique(canal: CanalProspection): boolean {
  return canal === "email";
}

export async function marquerReponseRecue(messageId: string): Promise<void> {
  await db
    .update(messagesProspection)
    .set({ statut: "repondu", dateReponse: new Date(), dateRelancePrevue: null })
    .where(eq(messagesProspection.id, messageId));
}

export async function relancerManuellement(messageId: string): Promise<void> {
  await db
    .update(messagesProspection)
    .set({
      statut: "relance_envoyee_manuellement",
      dateEnvoi: new Date(),
      dateRelancePrevue: null,
    })
    .where(
      and(
        eq(messagesProspection.id, messageId),
        eq(messagesProspection.statut, "relance_bloquee"),
      ),
    );
}

export async function annulerRelance(messageId: string): Promise<void> {
  await db
    .update(messagesProspection)
    .set({ statut: "annule", dateRelancePrevue: null })
    .where(eq(messagesProspection.id, messageId));
}

// À exécuter périodiquement (voir src/scripts/verifier-relances-prospection.ts) :
// traite chaque message dont la relance est due et encore en attente d'une
// réponse. Jamais bloquant pour l'appelant : une erreur sur un message est
// journalisée, pas remontée, pour ne pas interrompre le traitement des
// autres messages dus (même principe que notifierGroupesWhatsapp).
export async function traiterRelancesDues(maintenant = new Date()): Promise<void> {
  const messagesDus = await db
    .select({
      message: messagesProspection,
      campagne: campagnesProspection,
    })
    .from(messagesProspection)
    .innerJoin(
      campagnesProspection,
      eq(messagesProspection.campagneId, campagnesProspection.id),
    )
    .where(
      and(
        eq(messagesProspection.statut, "envoye"),
        isNotNull(messagesProspection.dateRelancePrevue),
        lte(messagesProspection.dateRelancePrevue, maintenant),
      ),
    );

  for (const { message, campagne } of messagesDus) {
    try {
      if (canalAutoriseRelanceAutomatique(campagne.canal)) {
        await envoyerRelanceEmail(
          message.destinataireIdentifiant,
          campagne.modeleMessage,
        );
        await db
          .update(messagesProspection)
          .set({ statut: "relance_programmee", dateRelancePrevue: null })
          .where(eq(messagesProspection.id, message.id));
      } else {
        await db
          .update(messagesProspection)
          .set({
            statut: "relance_bloquee",
            notePilotage:
              "Relance automatique impossible sur ce canal tant que le " +
              "contact n'a pas répondu : décision manuelle requise.",
          })
          .where(eq(messagesProspection.id, message.id));

        await notifierGroupesWhatsapp(
          "relance_prospection_bloquee",
          `Relance bloquée pour "${message.destinataireNom}" (campagne ` +
            `"${campagne.nom}", canal ${campagne.canal}) : le contact n'a ` +
            `pas répondu, à traiter en zone de pilotage.`,
        );
      }
    } catch (erreur) {
      console.error(
        `Traitement de la relance du message ${message.id} échoué`,
        erreur,
      );
    }
  }
}
