import { asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { questionnaires, questionsQuestionnaire } from "@/db/schema-metier";
import BadgeMidasErp from "@/components/badge-midaserp";
import PiedPageLegal from "@/components/pied-page-legal";
import RepondreForm from "./repondre-form";
import styles from "./repondre.module.css";

export const dynamic = "force-dynamic";

// Public, sans connexion (cf. src/proxy.ts) : refusé si le questionnaire
// n'est pas publié ou pas marqué accès public, pour ne jamais exposer un
// questionnaire interne ou en préparation en devinant son id.
export default async function RepondrePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [questionnaire] = await db
    .select()
    .from(questionnaires)
    .where(eq(questionnaires.id, id))
    .limit(1);

  if (!questionnaire || questionnaire.statut !== "publie" || !questionnaire.accesPublic) {
    notFound();
  }

  const questions = await db
    .select()
    .from(questionsQuestionnaire)
    .where(eq(questionsQuestionnaire.questionnaireId, id))
    .orderBy(asc(questionsQuestionnaire.ordre));

  return (
    <main className={styles.page}>
      <div className={styles.conteneur}>
        <header className={styles.entete}>
          <p className={styles.surTitre}>Questionnaire</p>
          <h1 className={styles.titre}>{questionnaire.titre}</h1>
          {questionnaire.description && <p className={styles.description}>{questionnaire.description}</p>}
        </header>

        <section className={`${styles.carte} cut`} aria-label="Formulaire de réponse">
          <RepondreForm questionnaireId={questionnaire.id} questions={questions} />
        </section>

        <footer className={styles.pied}>
          <div className={styles.piedMeta}>
            <BadgeMidasErp />
            <PiedPageLegal />
          </div>
        </footer>
      </div>
    </main>
  );
}
