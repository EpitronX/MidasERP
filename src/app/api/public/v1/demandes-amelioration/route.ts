import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { demandesAmelioration } from "@/db/schema-metier";
import { reponseProbleme } from "@/lib/api-publique-v1";
import { obtenirJetonApiPublique } from "@/lib/autorisation";
import {
  DEFAUT_ECRITURE,
  lireCorpsJson,
  verifierDebitProbleme,
} from "@/lib/limiteur-api-publique";
import { notifierNouveauFeedback } from "@/lib/notification-feedback";
import { demandeAmeliorationSchema, validerCorps } from "@/lib/validation";

// API publique versionnee v1 : canal de demandes d'amelioration, ouvert a
// toute cle API valide quel que soit son scope (comme /api/public/demandes-amelioration).
export async function POST(request: NextRequest) {
  const debit = verifierDebitProbleme(
    request,
    "public:demandes-amelioration:ecriture",
    DEFAUT_ECRITURE,
  );
  if (debit) return debit;

  const jeton = await obtenirJetonApiPublique(request);
  if (!jeton) {
    return reponseProbleme(401, "Jeton invalide, expire ou absent");
  }

  const lecture = await lireCorpsJson(request);
  if (!lecture.ok) {
    return reponseProbleme(lecture.statut, lecture.message);
  }
  const corps = lecture.corps;

  const validation = validerCorps(demandeAmeliorationSchema, corps);
  if (!validation.succes) {
    return reponseProbleme(400, "Corps invalide", validation.erreur);
  }

  const [cree] = await db
    .insert(demandesAmelioration)
    .values({
      titre: validation.donnees.titre,
      description: validation.donnees.description ?? null,
      origine: "api",
      utilisateurId: null,
      page: validation.donnees.page ?? null,
    })
    .returning({
      id: demandesAmelioration.id,
      statut: demandesAmelioration.statut,
    });

  await notifierNouveauFeedback({
    titre: validation.donnees.titre,
    description: validation.donnees.description ?? null,
    page: validation.donnees.page ?? null,
    auteurNom: null,
    auteurEmail: null,
  });

  return NextResponse.json(
    { id: cree.id, statut: cree.statut },
    { status: 201 },
  );
}
