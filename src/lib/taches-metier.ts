// Tâches métier asynchrones de la brique 1 ("Traitements asynchrones &
// Workflows") : envoi de factures par e-mail (à l'unité ou par lots) et
// relance des impayés. S'appuient sur la file d'attente partagée pg-boss
// (src/lib/file-attente.ts) : une tâche planifiée depuis une route API
// répond tout de suite ("prise en compte"), le conteneur worker
// (src/workers/index.ts) l'exécute en différé et pg-boss la rejoue en cas
// d'échec (SMTP indisponible, etc.), sans jamais la perdre en silence.
//
// Note légale (à confirmer) : l'envoi d'une facture ou d'une relance
// d'impayé est une communication contractuelle liée à la relation
// commerciale, distincte de la prospection par e-mail couverte par le
// consentement contacts.accepteEmails (RGPD-2, voir src/db/schema-metier.ts).
// Ces tâches n'exigent donc pas accepteEmails = true ; à faire confirmer
// si une lecture plus stricte est souhaitée.
import { and, eq, isNotNull, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { factures, contacts } from "@/db/schema-metier";
import { planifierTache } from "@/lib/file-attente";
import { envoyerEmail } from "@/lib/email";
import { construirePdfFacture } from "@/lib/facture-pdf-service";

export const NOM_TACHE_ENVOI_FACTURE = "metier.envoi_facture_email";
export const NOM_TACHE_RELANCE_IMPAYEE = "metier.relance_impayee";

export interface DonneesEnvoiFacture {
  factureId: string;
}

export interface DonneesRelanceImpayee {
  factureId: string;
}

/** Planifie l'envoi par e-mail d'une facture déjà validée (ou d'un avoir). */
export async function planifierEnvoiFacture(factureId: string): Promise<void> {
  await planifierTache<DonneesEnvoiFacture>(NOM_TACHE_ENVOI_FACTURE, {
    factureId,
  });
}

/** Planifie l'envoi par lots : une tâche par facture, traitées en parallèle
 * par le worker (voir surTache, concurrence par défaut 5). */
export async function planifierEnvoiFacturesLot(
  factureIds: string[],
): Promise<void> {
  for (const factureId of factureIds) {
    await planifierEnvoiFacture(factureId);
  }
}

export async function traiterEnvoiFacture(
  donnees: DonneesEnvoiFacture,
): Promise<void> {
  const resultat = await construirePdfFacture(donnees.factureId);
  if (!resultat.succes) {
    throw new Error(resultat.erreur);
  }
  if (!resultat.emailDestinataire) {
    throw new Error(
      `Facture ${resultat.numero} : le contact n'a pas d'adresse e-mail.`,
    );
  }

  await envoyerEmail({
    destinataire: resultat.emailDestinataire,
    sujet: `Votre facture ${resultat.numero}`,
    corpsTexte:
      `Bonjour,\n\nVeuillez trouver ci-joint votre facture ${resultat.numero}.\n\n` +
      `Cordialement.`,
    piecesJointes: [
      {
        nomFichier: `${resultat.numero}.pdf`,
        contenu: Buffer.from(resultat.pdf),
        typeMime: "application/pdf",
      },
    ],
  });
}

/**
 * Planifie une relance pour chaque facture validée, en retard de paiement
 * (échéance dépassée) et pas entièrement réglée. Appelé une fois par jour
 * par le conteneur cron (src/scripts/relancer-impayes.ts) ; le traitement
 * effectif (envoi de l'e-mail) se fait dans le worker, via
 * traiterRelanceImpayee, qui revérifie l'état de la facture au moment de
 * l'exécution (elle a pu être réglée entre-temps).
 */
export async function planifierRelancesImpayees(): Promise<number> {
  const aujourdhui = new Date().toISOString().slice(0, 10);

  const enRetard = await db
    .select({ id: factures.id })
    .from(factures)
    .where(
      and(
        eq(factures.statut, "validee"),
        isNotNull(factures.dateEcheance),
        lt(factures.dateEcheance, aujourdhui),
        sql`${factures.montantRegle} < ${factures.montantTtc} - 0.01`,
      ),
    );

  for (const facture of enRetard) {
    await planifierTache<DonneesRelanceImpayee>(NOM_TACHE_RELANCE_IMPAYEE, {
      factureId: facture.id,
    });
  }

  return enRetard.length;
}

export async function traiterRelanceImpayee(
  donnees: DonneesRelanceImpayee,
): Promise<void> {
  const [facture] = await db
    .select()
    .from(factures)
    .where(eq(factures.id, donnees.factureId))
    .limit(1);

  if (!facture || facture.statut !== "validee") {
    return; // Entre-temps annulée par avoir : rien à relancer.
  }
  if (Number(facture.montantRegle) >= Number(facture.montantTtc) - 0.01) {
    return; // Réglée entre-temps.
  }

  const [contact] = facture.contactId
    ? await db
        .select({ email: contacts.email })
        .from(contacts)
        .where(eq(contacts.id, facture.contactId))
        .limit(1)
    : [];

  if (!contact?.email) {
    throw new Error(
      `Relance facture ${facture.numero} : le contact n'a pas d'adresse e-mail.`,
    );
  }

  await envoyerEmail({
    destinataire: contact.email,
    sujet: `Relance : facture ${facture.numero} échue`,
    corpsTexte:
      `Bonjour,\n\nSauf erreur de notre part, la facture ${facture.numero} ` +
      `(échéance le ${facture.dateEcheance}) reste impayée à ce jour. ` +
      `Merci de procéder à son règlement ou de nous contacter.\n\nCordialement.`,
  });
}
