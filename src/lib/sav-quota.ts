import { and, count, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import { abonnements, clients, paliersTarifs, tickets } from "@/db/schema";

export type EtatQuotaSav = {
  ticketsCeMois: number;
  // null = Custom sans forfait encore négocié : aucun plafond connu,
  // jamais compté comme "hors forfait" (on ne sait pas encore ce qui a
  // été vendu).
  plafond: number | null;
  horsForfait: boolean;
};

// Logique pure, sans accès base : jamais bloquante (cf. README, "au-delà
// c'est en régie") — sert uniquement à afficher un signal, jamais à
// refuser la création d'un ticket.
export function evaluerQuotaSav(
  ticketsCeMois: number,
  plafond: number | null,
): EtatQuotaSav {
  return {
    ticketsCeMois,
    plafond,
    horsForfait: plafond !== null && ticketsCeMois > plafond,
  };
}

function debutMoisCourant(): Date {
  const maintenant = new Date();
  return new Date(Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth(), 1));
}

/**
 * Plafond de tickets SAV inclus pour ce client ce mois-ci : le forfait
 * négocié (abonnements.plafond_tickets_sav_negocie) prime quand renseigné
 * (Custom), sinon le plafond standard du palier (paliers_tarifs).
 */
export async function obtenirPlafondSav(clientId: string): Promise<number | null> {
  const [configuration] = await db
    .select({
      plafondNegocie: abonnements.plafondTicketsSavNegocie,
      plafondPalier: paliersTarifs.plafondTicketsSavParMois,
    })
    .from(abonnements)
    .innerJoin(clients, eq(clients.id, abonnements.clientId))
    .innerJoin(
      paliersTarifs,
      and(
        eq(paliersTarifs.palier, abonnements.palier),
        eq(paliersTarifs.typeStructure, clients.typeStructure),
      ),
    )
    .where(eq(abonnements.clientId, clientId))
    .limit(1);

  if (!configuration) return null;
  return configuration.plafondNegocie ?? configuration.plafondPalier;
}

export async function obtenirQuotaSav(clientId: string): Promise<EtatQuotaSav> {
  const [{ valeur }] = await db
    .select({ valeur: count() })
    .from(tickets)
    .where(
      and(eq(tickets.clientId, clientId), gte(tickets.createdAt, debutMoisCourant())),
    );

  const plafond = await obtenirPlafondSav(clientId);
  return evaluerQuotaSav(Number(valeur), plafond);
}

/**
 * Indique si le client a dépassé son quota SAV mensuel.
 * Fail-open : une erreur DB ne doit jamais bloquer la création d'un ticket SAV.
 */
export async function estQuotaDepasse(
  clientId: string,
  lireQuota: (id: string) => Promise<EtatQuotaSav> = obtenirQuotaSav,
): Promise<boolean> {
  try {
    const quota = await lireQuota(clientId);
    return quota.horsForfait;
  } catch {
    // Fail-open : on ne bloque jamais le SAV sur une erreur technique.
    return false;
  }
}
