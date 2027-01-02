import * as webpush from "web-push";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  abonnementsPush,
  preferencesNotifications,
  utilisateurs,
} from "@/db/schema-metier";

// Notifications push (accès mobile, choix D2/D5). Catégories disponibles :
// "financier" (échéances, paiements) et "billetterie" (ventes de billets,
// événements). Désactivées par défaut si les clés VAPID ne sont pas
// configurées, pour ne jamais faire échouer une action métier à cause d'une
// fonctionnalité annexe.
export type CategorieNotification = "financier" | "billetterie";

let vapidConfigure = false;

function sAssurerVapidConfigure(): boolean {
  if (vapidConfigure) return true;

  const clePublique = process.env.VAPID_PUBLIC_KEY;
  const clePrivee = process.env.VAPID_PRIVATE_KEY;
  const sujet = process.env.VAPID_SUBJECT;

  if (!clePublique || !clePrivee || !sujet) return false;

  webpush.setVapidDetails(sujet, clePublique, clePrivee);
  vapidConfigure = true;
  return true;
}

export type ChargeNotification = {
  titre: string;
  corps: string;
  url?: string;
};

// Rôles destinataires des notifications métier : le staff qui gère au
// quotidien finances et billetterie (même périmètre que la matrice de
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
      // Pas de ligne de préférences = activé par défaut (choix D5).
      return prefValeur !== false;
    });

    await Promise.allSettled(cible.map((d) => envoyerAuxClesEtNettoyer(d, charge)));
  } catch {
    // Fonctionnalité annexe : ne jamais faire échouer l'action métier appelante.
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
    // Abonnement expiré/révoqué côté navigateur : on le retire, sans
    // jamais faire échouer l'action métier qui a déclenché l'envoi.
    if (statusCode === 404 || statusCode === 410) {
      try {
        await db
          .delete(abonnementsPush)
          .where(eq(abonnementsPush.endpoint, destinataire.endpoint));
      } catch {
        // Nettoyage best-effort : l'abonnement sera retenté au prochain envoi.
      }
    }
  }
}

// Mention dans le chatter (choix D-CHAT2) : notification directe à une
// personne précise, pas une diffusion par catégorie financier/billetterie
// avec préférence désactivable, donc pas de jointure sur
// preferencesNotifications ici. Toujours envoyée quand un abonnement push
// existe pour cette personne : être mentionné attend une réponse, pas un
// flux d'actualité qu'on choisit de couper.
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
    // Fonctionnalité annexe : ne jamais faire échouer l'action métier appelante.
  }
}
