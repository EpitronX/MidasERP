import { and, eq, desc } from "drizzle-orm";
import { db } from "@/db";
import { tickets, messagesTicket } from "@/db/schema";
import {
  estTicketAFermer,
  MESSAGE_AUTO_FERMETURE,
  AUTEUR_AUTO_FERMETURE,
  AUTEUR_NOM_AUTO_FERMETURE,
} from "@/lib/sav-fermeture";

const DELAI_JOURS = 7;
const LOT_TAILLE = 100; // Traitement par lots pour éviter les timeouts

/**
 * Récupère la date du dernier message pour un ticket donné.
 * Retourne null si aucun message.
 */
async function obtenirDernierMessageDate(
  ticketId: string,
): Promise<Date | null> {
  const [dernier] = await db
    .select({ createdAt: messagesTicket.createdAt })
    .from(messagesTicket)
    .where(eq(messagesTicket.ticketId, ticketId))
    .orderBy(desc(messagesTicket.createdAt))
    .limit(1);
  return dernier?.createdAt ?? null;
}

/**
 * Traite un lot de tickets : vérifie l'éligibilité et ferme si nécessaire.
 * Retourne le nombre de tickets fermés dans ce lot.
 */
async function traiterLot(ticketsLot: typeof tickets.$inferSelect[]): Promise<number> {
  let fermes = 0;
  const maintenant = new Date();

  for (const ticket of ticketsLot) {
    const dernierMessage = await obtenirDernierMessageDate(ticket.id);
    const decision = estTicketAFermer(ticket, dernierMessage, maintenant, DELAI_JOURS);

    if (decision.doitFermer) {
      try {
        // Transaction : UPDATE statut + INSERT message système
        await db.transaction(async (tx) => {
          await tx
            .update(tickets)
            .set({ statut: "ferme" })
            .where(eq(tickets.id, ticket.id));

          await tx.insert(messagesTicket).values({
            ticketId: ticket.id,
            auteur: AUTEUR_AUTO_FERMETURE,
            auteurNom: AUTEUR_NOM_AUTO_FERMETURE,
            contenu: MESSAGE_AUTO_FERMETURE,
          });
        });
        fermes += 1;
        console.log(
          `Ticket ${ticket.id} (client ${ticket.clientId}) fermé automatiquement : ${decision.raison}`,
        );
      } catch (erreur) {
        console.error(
          `Échec fermeture ticket ${ticket.id} : ${(erreur as Error).message}`,
        );
        // On continue les autres tickets du lot
      }
    }
  }
  return fermes;
}

/**
 * Fonction principale : sélectionne les tickets "resolu" et traite par lots.
 * Idempotent : un ticket déjà "ferme" n'est pas retraité (filtré par statut).
 */
async function main() {
  console.log("=== Auto-fermeture tickets SAV - Début ===");
  console.log(`Heure: ${new Date().toISOString()}`);
  console.log(`Critère: statut="resolu" + inactivité > ${DELAI_JOURS} jour(s)`);

  let totalFermes = 0;
  let offset = 0;
  let aTraiter = true;

  while (aTraiter) {
    const lot = await db
      .select()
      .from(tickets)
      .where(
        and(
          eq(tickets.statut, "resolu"),
          // Optimisation : on peut pré-filtrer par createdAt < maintenant - 7j
          // mais le dernier message peut être plus récent, donc on filtre en mémoire
        ),
      )
      .orderBy(desc(tickets.createdAt))
      .limit(LOT_TAILLE)
      .offset(offset);

    if (lot.length === 0) {
      aTraiter = false;
      break;
    }

    const fermesLot = await traiterLot(lot);
    totalFermes += fermesLot;

    if (lot.length < LOT_TAILLE) {
      aTraiter = false;
    } else {
      offset += LOT_TAILLE;
    }
  }

  console.log(`\n--- Résumé ---`);
  console.log(`Tickets fermés automatiquement: ${totalFermes}`);
  console.log(`=== Auto-fermeture tickets SAV - Fin ===`);
}

main()
  .then(() => process.exit(0))
  .catch((erreur) => {
    console.error("Erreur fatale lors de l'auto-fermeture:", erreur);
    process.exit(1);
  });