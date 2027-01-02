// Journalisation/traçabilité IA (conformité AI Act / RGPD, règle 5 de la
// demande) : une ligne par question posée au copilote, avec les outils
// MCP réellement appelés et un résumé de la réponse. Jamais modifiée ni
// supprimée ensuite.
import { db } from "@/db";
import { journalIa } from "@/db/schema-metier";

export interface AppelOutilJournalise {
  nom: string;
  parametres: unknown;
}

export async function journaliserQuestionIa(params: {
  utilisateurId: string | null;
  question: string;
  outilsAppeles: AppelOutilJournalise[];
  reponseResume: string | null;
  statut: "succes" | "erreur" | "refuse";
  dureeMs: number;
}): Promise<void> {
  await db.insert(journalIa).values({
    utilisateurId: params.utilisateurId,
    question: params.question,
    outilsAppeles: params.outilsAppeles,
    reponseResume: params.reponseResume,
    statut: params.statut,
    dureeMs: params.dureeMs,
  });
}
