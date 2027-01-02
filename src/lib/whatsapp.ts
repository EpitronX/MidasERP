// Notifications WhatsApp de l'equipe (D-WA1 a D-WA5, thread "Integrer
// WhatsApp aux equipes MIDAS", 26/12/2026) : reception seule, l'ERP ecrit
// dans un ou plusieurs groupes WhatsApp dedies via l'API Cloud officielle
// de Meta (Groups API, verifie sur developers.facebook.com le 26/12/2026).
// Pas d'envoi individuel par defaut : voir whatsappGroupes dans
// src/db/schema-metier.ts.
//
// D-WA5 : "A determiner plus tard", le compte Meta Business (palier
// Official Business Account requis pour les groupes) n'est pas encore
// cree. Tant que WHATSAPP_TOKEN ou WHATSAPP_PHONE_NUMBER_ID manquent,
// envoyerNotificationWhatsapp() ne fait rien (pas d'erreur bloquante pour
// l'appelant) : voir whatsappConfigure().
//
// Le groupe lui-meme se cree par un appel ponctuel (hors de ce fichier,
// via la Groups API, POST /{phone_number_id}/groups) une fois le compte
// Meta Business verifie ; groupeId est ensuite saisi dans la fiche du
// groupe (ecran d'administration) pour que l'envoi fonctionne.

import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { whatsappGroupes } from "@/db/schema-metier";
import { estSentinelleEnv } from "@/lib/env";

function valeurWhatsapp(nom: "WHATSAPP_TOKEN" | "WHATSAPP_PHONE_NUMBER_ID"): string | undefined {
  const valeur = process.env[nom];
  if (typeof valeur !== "string") return undefined;
  const nettoyee = valeur.trim();
  if (nettoyee === "" || estSentinelleEnv(nettoyee)) return undefined;
  return nettoyee;
}

export function whatsappConfigure(): boolean {
  return Boolean(valeurWhatsapp("WHATSAPP_TOKEN") && valeurWhatsapp("WHATSAPP_PHONE_NUMBER_ID"));
}

function whatsappBase(): string {
  const phoneNumberId = valeurWhatsapp("WHATSAPP_PHONE_NUMBER_ID");
  return `https://graph.facebook.com/v27.0/${phoneNumberId}/messages`;
}

// Declencheurs du bundle "Essentiel" (D-WA3). Additif : un futur
// declencheur s'ajoute ici et en colonne notifieXxx sur whatsappGroupes,
// jamais en remplaçant une valeur existante.
export type DeclencheurWhatsapp =
  | "paiement_sans_facture"
  | "ticket_support_ouvert"
  // D5 (thread "Connecter mail/Insta/WhatsApp pour prospection",
  // 27/12/2026) : relance de prospection bloquee par la plateforme
  // (Instagram/WhatsApp, hors fenetre de reponse), a decider manuellement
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

// Envoie un message texte a un groupe WhatsApp deja cree cote Meta.
// N'appelle jamais Meta si whatsappConfigure() est faux ou si le groupe
// n'a pas encore de groupeId (en attente de creation) : voir
// notifierGroupesWhatsapp, qui filtre deja ces cas, mais la garde reste
// ici aussi pour un appel direct.
export async function envoyerMessageGroupeWhatsapp(
  groupeId: string,
  message: string,
): Promise<void> {
  if (!whatsappConfigure() || !groupeId) {
    return;
  }

  const token = valeurWhatsapp("WHATSAPP_TOKEN");
  if (!token) return;

  const reponse = await fetch(whatsappBase(), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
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
      `Envoi WhatsApp refuse (${reponse.status}) : ${await reponse.text()}`,
    );
  }
}

// Previent tous les groupes actifs souscrits a ce declencheur. Jamais
// bloquant pour l'appelant (creation d'un paiement, d'un ticket...) :
// une erreur d'envoi a un groupe ou de lecture des groupes est loguee,
// pas remontee, pour ne pas faire echouer l'operation metier a cause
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
          `Notification WhatsApp au groupe "${groupe.nom}" echouee`,
          erreur,
        );
      }
    }
  } catch (erreur) {
    console.error(
      `Notification WhatsApp (${declencheur}) impossible : lecture des groupes echouee`,
      erreur,
    );
  }
}
