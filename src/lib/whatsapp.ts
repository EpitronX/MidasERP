// Notifications WhatsApp de l'équipe (D-WA1 à D-WA5, thread "Intégrer
// WhatsApp aux équipes MIDAS", 26/12/2026) : réception seule, l'ERP écrit
// dans un ou plusieurs groupes WhatsApp dédiés via l'API Cloud officielle
// de Meta (Groups API, vérifié sur developers.facebook.com le 26/12/2026).
// Pas d'envoi individuel par défaut : voir whatsappGroupes dans
// src/db/schema-metier.ts.
//
// D-WA5 : "à déterminer plus tard", le compte Meta Business (palier
// Official Business Account requis pour les groupes) n'est pas encore
// créé. Tant que WHATSAPP_TOKEN ou WHATSAPP_PHONE_NUMBER_ID manquent,
// envoyerNotificationWhatsapp() ne fait rien (pas d'erreur bloquante pour
// l'appelant) : voir whatsappConfigure().
//
// Le groupe lui-même se crée par un appel ponctuel (hors de ce fichier,
// via la Groups API, POST /{phone_number_id}/groups) une fois le compte
// Meta Business vérifié ; groupeId est ensuite saisi dans la fiche du
// groupe (écran d'administration) pour que l'envoi fonctionne.

export function whatsappConfigure(): boolean {
  return Boolean(
    process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID,
  );
}

function whatsappBase(): string {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  return `https://graph.facebook.com/v27.0/${phoneNumberId}/messages`;
}

import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { whatsappGroupes } from "@/db/schema-metier";

// Déclencheurs du bundle "Essentiel" (D-WA3). Additif : un futur
// déclencheur s'ajoute ici et en colonne notifieXxx sur whatsappGroupes,
// jamais en remplaçant une valeur existante.
export type DeclencheurWhatsapp =
  | "paiement_sans_facture"
  | "ticket_support_ouvert"
  // D5 (thread "Connecter mail/Insta/WhatsApp pour prospection",
  // 27/12/2026) : relance de prospection bloquée par la plateforme
  // (Instagram/WhatsApp, hors fenêtre de réponse), à décider manuellement
  // en zone de pilotage.
  | "relance_prospection_bloquee";

const COLONNE_PAR_DECLENCHEUR: Record<DeclencheurWhatsapp, string> = {
  paiement_sans_facture: "notifiePaiementSansFacture",
  ticket_support_ouvert: "notifieTicketSupportOuvert",
  relance_prospection_bloquee: "notifieRelanceProspectionBloquee",
};

export function colonneDeclencheur(declencheur: DeclencheurWhatsapp): string {
  return COLONNE_PAR_DECLENCHEUR[declencheur];
}

// Envoie un message texte à un groupe WhatsApp déjà créé côté Meta.
// N'appelle jamais Meta si whatsappConfigure() est faux ou si le groupe
// n'a pas encore de groupeId (en attente de création) : voir
// notifierGroupesWhatsapp, qui filtre déjà ces cas, mais la garde reste
// ici aussi pour un appel direct.
export async function envoyerMessageGroupeWhatsapp(
  groupeId: string,
  message: string,
): Promise<void> {
  if (!whatsappConfigure() || !groupeId) {
    return;
  }

  const reponse = await fetch(whatsappBase(), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "group",
      to: groupeId,
      type: "text",
      text: { body: message },
    }),
  });

  if (!reponse.ok) {
    throw new Error(
      `Envoi WhatsApp refusé (${reponse.status}) : ${await reponse.text()}`,
    );
  }
}

// Prévient tous les groupes actifs souscrits à ce déclencheur. Jamais
// bloquant pour l'appelant (création d'un paiement, d'un ticket...) :
// une erreur d'envoi à un groupe ou de lecture des groupes est loguée,
// pas remontée, pour ne pas faire échouer l'opération métier à cause
// d'un souci WhatsApp.
export async function notifierGroupesWhatsapp(
  declencheur: DeclencheurWhatsapp,
  message: string,
): Promise<void> {
  if (!whatsappConfigure()) {
    return;
  }

  const COLONNE_SQL_PAR_DECLENCHEUR = {
    paiement_sans_facture: whatsappGroupes.notifiePaiementSansFacture,
    ticket_support_ouvert: whatsappGroupes.notifieTicketSupportOuvert,
    relance_prospection_bloquee:
      whatsappGroupes.notifieRelanceProspectionBloquee,
  } as const;
  const colonne = COLONNE_SQL_PAR_DECLENCHEUR[declencheur];

  try {
    const groupes = await db
      .select()
      .from(whatsappGroupes)
      .where(and(eq(whatsappGroupes.actif, true), eq(colonne, true)));

    for (const groupe of groupes) {
      if (!groupe.groupeId) {
        continue;
      }
      try {
        await envoyerMessageGroupeWhatsapp(groupe.groupeId, message);
      } catch (erreur) {
        console.error(
          `Notification WhatsApp au groupe "${groupe.nom}" échouée`,
          erreur,
        );
      }
    }
  } catch (erreur) {
    console.error(
      `Notification WhatsApp (${declencheur}) impossible : lecture des groupes échouée`,
      erreur,
    );
  }
}
