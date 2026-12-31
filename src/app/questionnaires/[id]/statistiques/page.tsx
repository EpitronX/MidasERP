import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { questionnaires } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { idSchema } from "@/lib/validation";
import StatistiquesQuestionnaire from "./statistiques-questionnaire";

export const dynamic = "force-dynamic";

export default async function StatistiquesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // Garde de rôle (défense en profondeur) : les statistiques agrègent les
  // réponses de tous les questionnaires (droit `pilotage` = lecture seule
  // dans la MATRICE). Placée AVANT toute requête.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (
    !session ||
    !estAutorise(session.role as Role, "questionnaires", "lecture")
  ) {
    redirect("/");
  }

  const { id } = await params;

  // IDOR : un identifiant non UUID ne part jamais vers la base, il est
  // rejeté en 404 local.
  if (!idSchema.safeParse(id).success) {
    notFound();
  }

  const [questionnaire] = await db
    .select()
    .from(questionnaires)
    .where(eq(questionnaires.id, id))
    .limit(1);

  if (!questionnaire) {
    notFound();
  }

  return (
    <main>
      <h1>Statistiques — {questionnaire.titre}</h1>
      <StatistiquesQuestionnaire questionnaireId={questionnaire.id} />
    </main>
  );
}
