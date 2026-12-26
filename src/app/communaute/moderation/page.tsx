import { cookies } from "next/headers";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import Link from "next/link";
import {
  contributionsCommunaute,
  contributionsCommunauteSignalements,
  forumFilsCommunaute,
  forumMessagesCommunaute,
  forumMessagesCommunauteSignalements,
} from "@/db/schema";
import { verifierJetonSession } from "@/lib/auth";
import ActionsModeration from "./actions-moderation";
import ActionsSignalement from "./actions-signalement";
import ActionsSignalementForum from "./actions-signalement-forum";

export const dynamic = "force-dynamic";

export default async function ModerationCommunautePage() {
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session_communaute")?.value ?? "",
  );

  if (!session || session.role !== "moderateur") {
    return (
      <main>
        <h1>Modération</h1>
        <p>Réservé aux modérateurs de l&apos;espace communautaire.</p>
      </main>
    );
  }

  const enAttente = await db
    .select()
    .from(contributionsCommunaute)
    .where(eq(contributionsCommunaute.statut, "soumis"))
    .orderBy(asc(contributionsCommunaute.createdAt));

  const signalements = await db
    .select({
      id: contributionsCommunauteSignalements.id,
      contributionId: contributionsCommunauteSignalements.contributionId,
      motif: contributionsCommunauteSignalements.motif,
      description: contributionsCommunauteSignalements.description,
      titreContribution: contributionsCommunaute.titre,
    })
    .from(contributionsCommunauteSignalements)
    .innerJoin(
      contributionsCommunaute,
      eq(
        contributionsCommunauteSignalements.contributionId,
        contributionsCommunaute.id,
      ),
    )
    .where(eq(contributionsCommunauteSignalements.statut, "ouvert"))
    .orderBy(asc(contributionsCommunauteSignalements.createdAt));

  const signalementsForum = await db
    .select({
      id: forumMessagesCommunauteSignalements.id,
      messageId: forumMessagesCommunauteSignalements.messageId,
      motif: forumMessagesCommunauteSignalements.motif,
      description: forumMessagesCommunauteSignalements.description,
      filId: forumMessagesCommunaute.filId,
      titreFil: forumFilsCommunaute.titre,
      contenuMessage: forumMessagesCommunaute.contenu,
    })
    .from(forumMessagesCommunauteSignalements)
    .innerJoin(
      forumMessagesCommunaute,
      eq(forumMessagesCommunauteSignalements.messageId, forumMessagesCommunaute.id),
    )
    .innerJoin(
      forumFilsCommunaute,
      eq(forumMessagesCommunaute.filId, forumFilsCommunaute.id),
    )
    .where(eq(forumMessagesCommunauteSignalements.statut, "ouvert"))
    .orderBy(asc(forumMessagesCommunauteSignalements.createdAt));

  return (
    <main>
      <h1>Modération de l&apos;espace communautaire</h1>

      <section>
        <h2>En attente de publication ({enAttente.length})</h2>
        {enAttente.length === 0 && <p>Rien en attente.</p>}
        <ul>
          {enAttente.map((contribution) => (
            <li key={contribution.id}>
              <strong>{contribution.titre}</strong> ({contribution.type})
              <p>{contribution.description}</p>
              {contribution.urlRessource && (
                <p>
                  Ressource :{" "}
                  <a href={contribution.urlRessource} target="_blank" rel="noopener noreferrer">
                    {contribution.urlRessource}
                  </a>
                </p>
              )}
              <ActionsModeration contributionId={contribution.id} />
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>Signalements ouverts ({signalements.length})</h2>
        {signalements.length === 0 && <p>Aucun signalement ouvert.</p>}
        <ul>
          {signalements.map((signalement) => (
            <li key={signalement.id}>
              <strong>{signalement.titreContribution}</strong> — {signalement.motif}
              {signalement.description && <p>{signalement.description}</p>}
              <ActionsSignalement
                signalementId={signalement.id}
                contributionId={signalement.contributionId}
              />
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>Signalements ouverts sur le forum ({signalementsForum.length})</h2>
        {signalementsForum.length === 0 && <p>Aucun signalement ouvert.</p>}
        <ul>
          {signalementsForum.map((signalement) => (
            <li key={signalement.id}>
              <strong>
                <Link href={`/communaute/forum/${signalement.filId}`}>
                  {signalement.titreFil}
                </Link>
              </strong>
              {" — "}
              {signalement.motif}
              {signalement.description && <p>{signalement.description}</p>}
              <p>
                <em>Message signalé :</em> {signalement.contenuMessage}
              </p>
              <ActionsSignalementForum
                signalementId={signalement.id}
                messageId={signalement.messageId}
              />
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
