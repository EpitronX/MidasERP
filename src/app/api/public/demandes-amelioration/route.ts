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
import {
  DEFAUT_ECRITURE,
  lireCorpsJson,
  verifierDebit,
} from "@/lib/limiteur-api-publique";
import { notifierNouveauFeedback } from "@/lib/notification-feedback";
import { demandeAmeliorationSchema, validerCorps } from "@/lib/validation";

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

  const session = obtenirSession(request);
  if (
    !session ||
    !estAutorise(session.role as Role, "demandesAmelioration", "lecture")
  ) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
  }

  const liste = await db
    .select()
    .from(demandesAmelioration)
    .orderBy(desc(demandesAmelioration.horodatage));

  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  // Canal ouvert (session ou jeton) : quota d'écriture explicite
  // DEFAUT_ECRITURE (30 requêtes / 60 s), plus strict qu'une lecture ;
  // le corps est borné avant parse et avant toute authentification.
  const debit = verifierDebit(
    request,
    "public:demandes-amelioration:ecriture",
    DEFAUT_ECRITURE,
  );
  if (debit) return debit;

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
    const jeton = obtenirJetonApiPublique(request);
    if (!jeton) {
      return NextResponse.json(
        { error: "Authentification requise (session ou jeton API)" },
        { status: 401 },
      );
    }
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
