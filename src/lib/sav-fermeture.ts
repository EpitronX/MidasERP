import type { InferSelectModel } from "drizzle-orm";
import { tickets } from "@/db/schema";

type Ticket = InferSelectModel<typeof tickets>;

/**
 * Détermine si un ticket SAV avec statut "resolu" doit être auto-fermé
 * après un délai d'inactivité (défaut 7 jours).
 *
 * Critère d'inactivité : date du dernier message dans messages_ticket,
 * ou createdAt du ticket s'il n'y a aucun message.
 *
 * @param ticket - Ticket avec statut "resolu"
 * @param dernierMessageDate - Date du dernier message (ou null si aucun message)
 * @param maintenant - Date de référence (injectable pour tests)
 * @param delaiJours - Délai d'inactivité en jours (défaut 7)
 * @returns { doitFermer: boolean; raison: string }
 */
export function estTicketAFermer(
  ticket: Pick<Ticket, "id" | "statut" | "createdAt">,
  dernierMessageDate: Date | null,
  maintenant: Date,
  delaiJours = 7,
): { doitFermer: boolean; raison: string } {
  // Seuls les tickets "resolu" sont concernés
  if (ticket.statut !== "resolu") {
    return {
      doitFermer: false,
      raison: `Statut "${ticket.statut}" non éligible (seul "resolu" l'est)`,
    };
  }

  // Date de référence pour l'inactivité : le plus récent entre dernier message et création ticket
  // (cas improbable où un message serait daté avant la création du ticket)
  const dateReference =
    dernierMessageDate && dernierMessageDate > ticket.createdAt
      ? dernierMessageDate
      : ticket.createdAt;

  // Calcul du seuil (maintenant - delaiJours)
  const seuil = new Date(maintenant.getTime() - delaiJours * 24 * 60 * 60 * 1000);

  if (dateReference < seuil) {
    const joursInactivite = Math.floor(
      (maintenant.getTime() - dateReference.getTime()) / (24 * 60 * 60 * 1000),
    );
    return {
      doitFermer: true,
      raison: `Inactif depuis ${joursInactivite} jour(s) (dernière activité: ${dateReference.toISOString().slice(0, 10)}, seuil: ${seuil.toISOString().slice(0, 10)})`,
    };
  }

  const joursInactivite = Math.floor(
    (maintenant.getTime() - dateReference.getTime()) / (24 * 60 * 60 * 1000),
  );
  return {
    doitFermer: false,
    raison: `Actif (inactif depuis ${joursInactivite} jour(s), dernière activité: ${dateReference.toISOString().slice(0, 10)})`,
  };
}

/**
 * Message système ajouté lors de l'auto-fermeture.
 * Conforme au modèle opératoire §4.3 : "auto-fermeture après 7 j sans réponse".
 */
export const MESSAGE_AUTO_FERMETURE =
  "Ticket fermé automatiquement après 7 jours sans réponse suite à la résolution.";

/**
 * Auteur du message système d'auto-fermeture.
 */
export const AUTEUR_AUTO_FERMETURE = "editeur" as const;

/**
 * Nom affiché pour le message système d'auto-fermeture.
 */
export const AUTEUR_NOM_AUTO_FERMETURE = "MIDAS (auto-fermeture)";