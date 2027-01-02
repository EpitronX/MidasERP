import * as webpush from "web-push";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  abonnementsPush,
  preferencesNotifications,
  utilisateurs,
} from "@/db/schema-metier";
import { estSentinelleEnv } from "@/lib/env";

// Notifications push (acces mobile, choix D2/D5). Categories disponibles :
// "financier" (echeances, paiements) et "billetterie" (ventes de billets,
// evenements). Desactivees par defaut si les cles VAPID ne sont pas
// configurees, pour ne jamais faire echouer une action metier a cause d'une
// fonctionnalite annexe.
export type CategorieNotification = "financier" | "billetterie";

let vapidConfigure = false;
let avertissementVapidLogue = false;

function lireVapid(nom: "VAPID_PUBLIC_KEY" | "VAPID_PRIVATE_KEY" | "VAPID_SUBJECT"): string | undefined {
  const valeur = process.env[nom];
  if (typeof valeur !== "string") return undefined;
  const nettoyee = valeur.trim();
  if (nettoyee === "" || estSentinelleEnv(nettoyee)) return undefined;
  return nettoyee;
}

function sAssurerVapidConfigure(): boolean {
  if (vapidConfigure) return true;

  const clePublique = lireVapid("VAPID_PUBLIC_KEY");
  const clePrivee = lireVapid("VAPID_PRIVATE_KEY");
  const sujet = lireVapid("VAPID_SUBJECT");

  if (!clePublique || !clePrivee || !sujet) {
    if (!avertissementVapidLogue && (process.env.VAPID_PUBLIC_KEY || process.env.VAPID_PRIVATE_KEY || process.env.VAPID_SUBJECT)) {
      // Config partielle/placeholder : degrader silencieusement mais signaler une fois.
      console.warn("[push] Configuration VAPID absente/incomplete/placeholder : notifications push desactivees.");
      avertissementVapidLogue = true;
    }
    return false;
  }

  webpush.setVapidDetails(sujet, clePublique, clePrivee);
  vapidConfigure = true;
  return true;
}

export type ChargeNotification = {
  titre: string;
  corps: string;
  url?: string;
};

// Roles destinataires des notifications metier : le staff qui gere au
// quotidien finances et billetterie (meme perimetre que la matrice de
// droits sur ces tables, voir src/lib/autorisation.ts).
const ROLES_DESTINATAIRES = ["administrateur", "gestionnaire"] as const;

export async function notifier(
  categorie: CategorieNotification,
  charge: ChargeNotification,
): Promise<void> {
  if (!sAssurerVapidConfigure()) return;

  try {
    const destinataires = await db
      .select({
        endpoint: abonnementsPush.endpoint,
        cleP256dh: abonnementsPush.cleP256dh,
        cleAuth: abonnementsPush.cleAuth,
        financier: preferencesNotifications.financier,
        billetterie: preferencesNotifications.billetterie,
      })
      .from(abonnementsPush)
      .innerJoin(utilisateurs, eq(utilisateurs.id, abonnementsPush.utilisateurId))
      .leftJoin(
        preferencesNotifications,
        eq(preferencesNotifications.utilisateurId, utilisateurs.id),
      )
      .where(inArray(utilisateurs.role, ROLES_DESTINATAIRES));

    const cible = destinataires.filter((d) => {
      const prefValeur = categorie === "financier" ? d.financier : d.billetterie;
      // Pas de ligne de preferences = active par defaut (choix D5).
      return prefValeur !== false;
    });

    await Promise.allSettled(cible.map((d) => envoyerAuxClesEtNettoyer(d, charge)));
  } catch {
    // Fonctionnalite annexe : ne jamais faire echouer l'action metier appelante.
  }
}

async function envoyerAuxClesEtNettoyer(
  destinataire: { endpoint: string; cleP256dh: string; cleAuth: string },
  charge: ChargeNotification,
): Promise<void> {
  try {
    await webpush.sendNotification(
      {
        endpoint: destinataire.endpoint,
        keys: { p256dh: destinataire.cleP256dh, auth: destinataire.cleAuth },
      },
      JSON.stringify({
        titre: charge.titre,
        corps: charge.corps,
        url: charge.url ?? "/",
      }),
    );
  } catch (erreur) {
    const statusCode =
      erreur && typeof erreur === "object" && "statusCode" in erreur
        ? (erreur as { statusCode?: number }).statusCode
        : undefined;
    // Abonnement expire/revoque cote navigateur : on le retire, sans
    // jamais faire echouer l'action metier qui a declenche l'envoi.
    if (statusCode === 404 || statusCode === 410) {
      try {
        await db
          .delete(abonnementsPush)
          .where(eq(abonnementsPush.endpoint, destinataire.endpoint));
      } catch {
        // Nettoyage best-effort : l'abonnement sera retente au prochain envoi.
      }
    }
  }
}

// Mention dans le chatter (choix D-CHAT2) : notification directe a une
// personne precise, pas une diffusion par categorie financier/billetterie
// avec preference desactivable, donc pas de jointure sur
// preferencesNotifications ici. Toujours envoyee quand un abonnement push
// existe pour cette personne : etre mentionne attend une reponse, pas un
// flux d'actualite qu'on choisit de couper.
export async function notifierMention(
  utilisateurId: string,
  charge: ChargeNotification,
): Promise<void> {
  if (!sAssurerVapidConfigure()) return;

  try {
    const destinataires = await db
      .select({
        endpoint: abonnementsPush.endpoint,
        cleP256dh: abonnementsPush.cleP256dh,
        cleAuth: abonnementsPush.cleAuth,
      })
      .from(abonnementsPush)
      .where(eq(abonnementsPush.utilisateurId, utilisateurId));

    await Promise.allSettled(
      destinataires.map((d) => envoyerAuxClesEtNettoyer(d, charge)),
    );
  } catch {
    // Fonctionnalite annexe : ne jamais faire echouer l'action metier appelante.
  }
}
