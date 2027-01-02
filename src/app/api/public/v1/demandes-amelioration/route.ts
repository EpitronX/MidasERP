import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { demandesAmelioration } from "@/db/schema-metier";
import { reponseProbleme } from "@/lib/api-publique-v1";
import { obtenirJetonApiPublique } from "@/lib/autorisation";
import { DEFAUT_ECRITURE, lireCorpsJson, verifierDebitProbleme } from "@/lib/limiteur-api-publique";
import {
  DEFAUT_CLE_API_ECRITURE,
  verifierDebitCleApiProbleme,
} from "@/lib/limiteur-cles-api";
import { notifierNouveauFeedback } from "@/lib/notification-feedback";
import { demandeAmeliorationSchema, validerCorps } from "@/lib/validation";

// API publique versionnee v1 : canal de demandes d'amelioration, ouvert a
// toute cle API valide quel que soit son scope (comme /api/public/demandes-amelioration).
// Rate-limit en deux couches (défense en profondeur) :
// 1. IP-based (limiteur-api-publique.ts) : protège la vérification JWT elle-même
// 2. Par clé API (limiteur-cles-api.ts) : quota partagé multi-instances par cleId
export async function POST(request: NextRequest) {
  // Couche 1 : IP-based (protège la vérification Ed25519)
  const debitIp = verifierDebitProbleme(
    request,
    "public:demandes-amelioration:ecriture",
    DEFAUT_ECRITURE,
  );
  if (debitIp) return debitIp;

  const jeton = await obtenirJetonApiPublique(request);
  if (!jeton) {
    return reponseProbleme(401, "Jeton invalide, expiré ou absent");
  }

  // Couche 2 : par clé API (quota partagé multi-instances, format RFC 7807)
  const debitCle = await verifierDebitCleApiProbleme(
    request,
    jeton.cleId ?? "inconnue",
    "demandes-amelioration",
    "ecriture",
    DEFAUT_CLE_API_ECRITURE,
  );
  if (debitCle) return debitCle;

  // Note: pas de vérification de scope pour ce canal (ouvert à toute clé valide)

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
