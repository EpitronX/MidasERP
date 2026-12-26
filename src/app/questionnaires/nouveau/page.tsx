import { MODELES_QUESTIONNAIRE } from "@/lib/questionnaire-modeles";
import NouveauQuestionnaireForm from "./nouveau-questionnaire-form";

export default function NouveauQuestionnairePage() {
  return (
    <main>
      <h1>Nouveau questionnaire</h1>
      <NouveauQuestionnaireForm
        modeles={MODELES_QUESTIONNAIRE.map((m) => ({
          cle: m.cle,
          titre: m.titre,
          description: m.description,
        }))}
      />
    </main>
  );
}
