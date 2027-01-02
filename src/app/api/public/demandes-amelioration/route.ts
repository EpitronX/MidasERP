import { desc, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { demandesAmelioration, utilisateurs } from "@/db/schema-metier";
import {
  estAutorise,
  obtenirJetonApiPublique,
  obtenirSession,
  type Role,
} from "@/lib/autorisation";
import { DEFAUT_ECRITURE, lireCorpsJson, verifierDebit } from "@/lib/limiteur-api-publique";
import {
  DEFAUT_CLE_API_ECRITURE,
  verifierDebitCleApi,
} from "@/lib/limiteur-cles-api";
import { notifierNouveauFeedback } from "@/lib/notification-feedback";
import { demandeAmeliorationSchema, validerCorps } from "@/lib/validation";

// Bornage de la liste de triage (P3-1) : on ne renvoie que les N demandes
// les plus récentes, plafond fixe comme /api/erreurs (LIMITE_LISTE) — pas
// de paramètre ?limit, le nombre d'appelants est déjà réduit au rôle
// "editeur" par la MATRICE.
const LIMITE_LISTE = 100;

// Canal de demandes de mise à jour / amélioration (D5) : même logique
// d'ouverture que /api/erreurs, mais accessible aussi à toute clé API
// publique valide, quel que soit son scope (une demande n'est pas liée à
// une table précise). GET reste interne (triage par l'équipe MIDAS, rôle
// "editeur"), jamais exposé à une clé API dans cette première version.
export async function GET(request: NextRequest) {
  const debit = verifierDebit(request, "public:demandes-amelioration:lecture", {
    maxRequetes: 360,
    fenetreMs: 60_000,
  });
  if (debit) return debit;

  // 401/403 distincts, convention verifierDroit (src/lib/autorisation.ts) :
  // aucune session = non authentifié (401), session présente mais rôle
  // refusé par la MATRICE = non autorisé (403). Le contrat reste { error }.
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }
  if (!estAutorise(session.role as Role, "demandesAmelioration", "lecture")) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
  }

  const liste = await db
    .select()
    .from(demandesAmelioration)
    .orderBy(desc(demandesAmelioration.horodatage))
    .limit(LIMITE_LISTE);

  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  // Canal ouvert (session ou jeton) : quota d'écriture explicite
  // DEFAUT_ECRITURE (30 requêtes / 60 s), plus strict qu'une lecture ;
  // le corps est borné avant parse et avant toute authentification.
  // Couche 1 : IP-based (protège la vérification Ed25519 / lecture corps)
  const debitIp = verifierDebit(
    request,
    "public:demandes-amelioration:ecriture",
    DEFAUT_ECRITURE,
  );
  if (debitIp) return debitIp;

  const lecture = await lireCorpsJson(request);
  if (!lecture.ok) {
    return NextResponse.json(
      { error: lecture.message },
      { status: lecture.statut },
    );
  }

  const validation = validerCorps(demandeAmeliorationSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const session = obtenirSession(request);
  let utilisateurId: string | null = null;
  let origine: string;

  if (session) {
    if (
      !estAutorise(session.role as Role, "demandesAmelioration", "ecriture")
    ) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
    }
    utilisateurId = session.userId;
    origine = "interne";
  } else {
    const jeton = await obtenirJetonApiPublique(request);
    if (!jeton) {
      return NextResponse.json(
        { error: "Authentification requise (session ou jeton API)" },
        { status: 401 },
      );
    }

    // Couche 2 : par clé API (quota partagé multi-instances) — seulement pour le chemin API
    const debitCle = await verifierDebitCleApi(
      request,
      jeton.cleId ?? "inconnue",
      "demandes-amelioration",
      "ecriture",
      DEFAUT_CLE_API_ECRITURE,
    );
    if (debitCle) return debitCle;

    origine = "api";
  }

  const [cree] = await db
    .insert(demandesAmelioration)
    .values({
      titre: validation.donnees.titre,
      description: validation.donnees.description ?? null,
      origine,
      utilisateurId,
      page: validation.donnees.page ?? null,
    })
    .returning({
      id: demandesAmelioration.id,
      statut: demandesAmelioration.statut,
    });

  // Notification best effort : ne doit jamais faire échouer la création
  // du retour, voir src/lib/notification-feedback.ts.
  const auteur = utilisateurId
    ? (
        await db
          .select({ nom: utilisateurs.nom, email: utilisateurs.email })
          .from(utilisateurs)
          .where(eq(utilisateurs.id, utilisateurId))
          .limit(1)
      )[0]
    : null;

  await notifierNouveauFeedback({
    titre: validation.donnees.titre,
    description: validation.donnees.description ?? null,
    page: validation.donnees.page ?? null,
    auteurNom: auteur?.nom ?? null,
    auteurEmail: auteur?.email ?? null,
  });

  return NextResponse.json(
    { id: cree.id, statut: cree.statut },
    { status: 201 },
  );
}
