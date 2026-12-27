import { NextRequest, NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { demandesAmelioration } from "@/db/schema-metier";
import {
  estAutorise,
  obtenirJetonApiPublique,
  obtenirSession,
  type Role,
} from "@/lib/autorisation";
import { demandeAmeliorationSchema, validerCorps } from "@/lib/validation";

// Canal de demandes de mise à jour / amélioration (D5) : même logique
// d'ouverture que /api/erreurs, mais accessible aussi à toute clé API
// publique valide, quel que soit son scope (une demande n'est pas liée à
// une table précise). GET reste interne (triage par l'équipe MIDAS, rôle
// "editeur"), jamais exposé à une clé API dans cette première version.
export async function GET(request: NextRequest) {
  const session = obtenirSession(request);
  if (!session || !estAutorise(session.role as Role, "demandesAmelioration", "lecture")) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
  }

  const liste = await db
    .select()
    .from(demandesAmelioration)
    .orderBy(desc(demandesAmelioration.horodatage));

  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const validation = validerCorps(demandeAmeliorationSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const session = obtenirSession(request);
  let utilisateurId: string | null = null;
  let origine: string;

  if (session) {
    if (!estAutorise(session.role as Role, "demandesAmelioration", "ecriture")) {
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
    })
    .returning({ id: demandesAmelioration.id, statut: demandesAmelioration.statut });

  return NextResponse.json({ id: cree.id, statut: cree.statut }, { status: 201 });
}
