import { and, eq, isNull } from "drizzle-orm";
import { db } from "../db";
import { notifications, preferencesNotifications, utilisateurs } from "../db/schema-metier";
import { envoyerEmailTransactionnel } from "../lib/email-transactionnel";

// À exécuter une fois par jour (planifié côté infrastructure, service
// Docker "cron", voir Dockerfile et docker-compose.yml) : regroupe, pour
// chaque utilisateur ayant choisi le mode "resume_quotidien" (choix D1 du
// 27/12/2026), toutes ses notifications pas encore incluses dans un
// résumé, dans un seul email. Les notifications elles-mêmes sont déjà
// créées en temps réel dans le centre in-app (voir src/lib/push.ts) :
// seul l'envoi par email est différé ici.
//
// Usage : DATABASE_URL=... BREVO_API_KEY=... BREVO_EXPEDITEUR=... \
//   npx tsx src/scripts/envoyer-resume-notifications.ts

async function construireHtml(
  titreUtilisateur: string,
  items: { titre: string; corps: string }[],
): Promise<string> {
  const lignes = items
    .map((n) => `<li><strong>${n.titre}</strong> — ${n.corps}</li>`)
    .join("");
  return `<p>Bonjour ${titreUtilisateur},</p><p>Voici le résumé de vos notifications MIDAS ERP des dernières 24 heures :</p><ul>${lignes}</ul>`;
}

async function main() {
  const utilisateursResume = await db
    .select({ id: utilisateurs.id, nom: utilisateurs.nom, email: utilisateurs.email })
    .from(preferencesNotifications)
    .innerJoin(utilisateurs, eq(utilisateurs.id, preferencesNotifications.utilisateurId))
    .where(eq(preferencesNotifications.mode, "resume_quotidien"));

  for (const utilisateur of utilisateursResume) {
    const aResumer = await db
      .select()
      .from(notifications)
      .where(
        and(
          eq(notifications.utilisateurId, utilisateur.id),
          isNull(notifications.resumeEnvoyeLe),
        ),
      );

    if (aResumer.length === 0) continue;

    const html = await construireHtml(utilisateur.nom, aResumer);
    const envoye = await envoyerEmailTransactionnel({
      destinataire: utilisateur.email,
      sujet: `MIDAS ERP — ${aResumer.length} notification(s) du jour`,
      html,
    });

    if (!envoye) {
      console.log(
        `Résumé non envoyé à ${utilisateur.email} (BREVO_API_KEY absente ou envoi refusé).`,
      );
      continue;
    }

    await db
      .update(notifications)
      .set({ resumeEnvoyeLe: new Date() })
      .where(
        and(
          eq(notifications.utilisateurId, utilisateur.id),
          isNull(notifications.resumeEnvoyeLe),
        ),
      );

    console.log(`Résumé envoyé à ${utilisateur.email} (${aResumer.length} notification(s)).`);
  }
}

main()
  .then(() => process.exit(0))
  .catch((erreur) => {
    console.error(erreur);
    process.exit(1);
  });
