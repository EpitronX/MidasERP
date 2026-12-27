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
// évènements). Désactivées par défaut si les clés VAPID ne sont pas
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

  await Promise.all(
    cible.map((d) =>
      webpush
        .sendNotification(
          {
            endpoint: d.endpoint,
            keys: { p256dh: d.cleP256dh, auth: d.cleAuth },
          },
          JSON.stringify({
            titre: charge.titre,
            corps: charge.corps,
            url: charge.url ?? "/",
          }),
        )
        .catch(async (erreur: { statusCode?: number }) => {
          // Abonnement expiré/révoqué côté navigateur : on le retire, sans
          // jamais faire échouer l'action métier qui a déclenché l'envoi.
          if (erreur?.statusCode === 404 || erreur?.statusCode === 410) {
            await db
              .delete(abonnementsPush)
              .where(eq(abonnementsPush.endpoint, d.endpoint));
          }
        }),
    ),
  );
}
