import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifierDroit, obtenirSession } from "@/lib/autorisation";
import { validerCorps } from "@/lib/validation";
import { copiloteIaEstActif } from "@/lib/ia/parametres";
import { poserQuestionCopilote } from "@/lib/ia/ollama-client";
import { journaliserQuestionIa } from "@/lib/ia/journal";

// Une donnée externe n'est jamais un champ texte libre arbitraire de ce
// corps de requête : elle vient du serveur (page publique, OCR...), pas
// de la saisie de l'utilisateur de ce formulaire. Ce endpoint accepte
// néanmoins que l'appelant (une page interne qui vient d'afficher une
// telle donnée) la joigne explicitement, encapsulée en amont par
// l'appelant si besoin, ou laissée à encapsuler ici ; on ne fait
// confiance qu'au champ source, jamais au contenu.
const corpsSchema = z.object({
  question: z.string().min(1).max(2000),
  donneesExternes: z
    .array(z.object({ source: z.string().min(1).max(200), contenu: z.string().max(20000) }))
    .max(10)
    .optional(),
});

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "copiloteIa", "lecture");
  if (refus) return refus;

  const validation = validerCorps(corpsSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const session = obtenirSession(request);
  const debut = Date.now();

  if (!(await copiloteIaEstActif())) {
    await journaliserQuestionIa({
      utilisateurId: session?.userId ?? null,
      question: validation.donnees.question,
      outilsAppeles: [],
      reponseResume: null,
      statut: "refuse",
      dureeMs: Date.now() - debut,
    });
    return NextResponse.json(
      { error: "Le copilote IA est désactivé pour cette organisation." },
      { status: 403 },
    );
  }

  try {
    const resultat = await poserQuestionCopilote({
      question: validation.donnees.question,
      donneesExternes: validation.donnees.donneesExternes,
    });

    await journaliserQuestionIa({
      utilisateurId: session?.userId ?? null,
      question: validation.donnees.question,
      outilsAppeles: resultat.outilsAppeles.map((o) => ({
        nom: o.nom,
        parametres: o.parametres,
      })),
      reponseResume: resultat.reponse.slice(0, 2000),
      statut: resultat.refus ? "refuse" : "succes",
      dureeMs: Date.now() - debut,
    });

    return NextResponse.json({
      reponse: resultat.reponse,
      outilsAppeles: resultat.outilsAppeles.map((o) => o.nom),
    });
  } catch (erreur) {
    await journaliserQuestionIa({
      utilisateurId: session?.userId ?? null,
      question: validation.donnees.question,
      outilsAppeles: [],
      reponseResume: null,
      statut: "erreur",
      dureeMs: Date.now() - debut,
    });
    console.error("Erreur copilote IA :", erreur);
    return NextResponse.json(
      { error: "Le copilote IA n'a pas pu répondre (service Ollama indisponible ?)." },
      { status: 502 },
    );
  }
}
