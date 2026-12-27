import * as webpush from "web-push";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  abonnementsPush,
  notifications,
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

// Toujours vrai : les utilisateurs ciblés par catégorie reçoivent la
// notification dans le centre in-app (cloche), quel que soit leur mode de
// remise. Le mode ("temps_reel" vs "resume_quotidien", choix D1 du
// 27/12/2026) ne décide que du canal immédiat : push tout de suite, ou
// regroupement dans le résumé quotidien par email (voir
// src/scripts/envoyer-resume-notifications.ts) sans push à l'instant T.
export async function notifier(
  categorie: CategorieNotification,
  charge: ChargeNotification,
): Promise<void> {
  const destinatairesEligibles = await db
    .select({
      utilisateurId: utilisateurs.id,
      financier: preferencesNotifications.financier,
      billetterie: preferencesNotifications.billetterie,
      mode: preferencesNotifications.mode,
    })
    .from(utilisateurs)
    .leftJoin(
      preferencesNotifications,
      eq(preferencesNotifications.utilisateurId, utilisateurs.id),
    )
    .where(inArray(utilisateurs.role, ROLES_DESTINATAIRES));

  const cible = destinatairesEligibles.filter((d) => {
    const prefValeur = categorie === "financier" ? d.financier : d.billetterie;
    // Pas de ligne de préférences = activé par défaut (choix D5).
    return prefValeur !== false;
  });

  if (cible.length === 0) return;

  // Centre in-app : toujours créé, indépendamment du mode et de l'état de
  // la configuration push ci-dessous.
  await db.insert(notifications).values(
    cible.map((d) => ({
      utilisateurId: d.utilisateurId,
      categorie,
      titre: charge.titre,
      corps: charge.corps,
      url: charge.url ?? null,
    })),
  );

  const aEnvoyerEnTempsReel = cible.filter(
    (d) => (d.mode ?? "temps_reel") === "temps_reel",
  );
  if (aEnvoyerEnTempsReel.length === 0) return;
  if (!sAssurerVapidConfigure()) return;

  const abonnements = await db
    .select({
      endpoint: abonnementsPush.endpoint,
      cleP256dh: abonnementsPush.cleP256dh,
      cleAuth: abonnementsPush.cleAuth,
    })
    .from(abonnementsPush)
    .where(
      inArray(
        abonnementsPush.utilisateurId,
        aEnvoyerEnTempsReel.map((d) => d.utilisateurId),
      ),
    );

  await Promise.all(
    abonnements.map((d) =>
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
