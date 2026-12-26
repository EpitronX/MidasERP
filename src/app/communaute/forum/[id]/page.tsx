import { cookies } from "next/headers";
import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import {
  contributeursCommunaute,
  forumFilsCommunaute,
  forumMessagesCommunaute,
} from "@/db/schema";
import { verifierJetonSession } from "@/lib/auth";
import { contenuVisibleMessage } from "@/lib/forum-communaute";
import FormulaireReponse from "./formulaire-reponse";
import ActionsMessage from "./actions-message";

export const dynamic = "force-dynamic";

export default async function FilCommunautePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [fil] = await db
    .select()
    .from(forumFilsCommunaute)
    .where(eq(forumFilsCommunaute.id, id))
    .limit(1);
  if (!fil) {
    notFound();
  }

  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session_communaute")?.value ?? "",
  );
  const estModerateur = session?.role === "moderateur";

  const messages = await db
    .select({
      id: forumMessagesCommunaute.id,
      contenu: forumMessagesCommunaute.contenu,
      masque: forumMessagesCommunaute.masque,
      masqueMotif: forumMessagesCommunaute.masqueMotif,
      createdAt: forumMessagesCommunaute.createdAt,
      auteurNomAffiche: contributeursCommunaute.nomAffiche,
    })
    .from(forumMessagesCommunaute)
    .innerJoin(
      contributeursCommunaute,
      eq(forumMessagesCommunaute.contributeurId, contributeursCommunaute.id),
    )
    .where(eq(forumMessagesCommunaute.filId, id))
    .orderBy(asc(forumMessagesCommunaute.createdAt));

  return (
    <main>
      <p>
        {fil.type === "contribution" ? (
          <Link href={`/communaute/${fil.contributionId}`}>
            ← Retour à la contribution
          </Link>
        ) : (
          <Link href="/communaute/forum">← Retour au forum</Link>
        )}
      </p>
      <h1>{fil.titre}</h1>

      <ul>
        {messages.map((message) => {
          const contenu = contenuVisibleMessage(message, estModerateur);
          return (
            <li key={message.id}>
              <p>
                <strong>{message.auteurNomAffiche}</strong>
                {" · "}
                {new Date(message.createdAt).toLocaleString("fr-FR")}
              </p>
              {contenu === null ? (
                <p>
                  <em>
                    Message masqué par la modération
                    {message.masqueMotif ? ` (${message.masqueMotif})` : ""}.
                  </em>
                </p>
              ) : (
                <p>{contenu}</p>
              )}
              {message.masque && estModerateur && (
                <p>
                  <em>
                    Masqué{message.masqueMotif ? ` : ${message.masqueMotif}` : ""}{" "}
                    (visible de vous seul, en tant que modérateur).
                  </em>
                </p>
              )}
              <ActionsMessage
                messageId={message.id}
                masque={message.masque}
                estModerateur={estModerateur}
              />
            </li>
          );
        })}
        {messages.length === 0 && <li>Aucun message pour l&apos;instant.</li>}
      </ul>

      <FormulaireReponse filId={id} />
    </main>
  );
}
