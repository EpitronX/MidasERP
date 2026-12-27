import { NextRequest, NextResponse } from "next/server";
import { count, ne } from "drizzle-orm";
import { db } from "@/db";
import { utilisateurs } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { utilisateurSchema, validerCorps } from "@/lib/validation";
import { hasherMotDePasse } from "@/lib/auth";
import { estViolationUniciteEmail } from "@/lib/api";
import { evaluerPlafondUtilisateurs, plafondUtilisateurs } from "@/lib/utilisateurs-quota";

// Jamais motDePasseHash dans une réponse API.
const COLONNES_PUBLIQUES = {
  id: utilisateurs.id,
  nom: utilisateurs.nom,
  email: utilisateurs.email,
  role: utilisateurs.role,
  actif: utilisateurs.actif,
  artisteId: utilisateurs.artisteId,
  createdAt: utilisateurs.createdAt,
};

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "utilisateurs", "lecture");
  if (refus) return refus;

  // Comptes "editeur" (équipe MIDAS) hors de cet écran, voir creer-editeur.ts.
  const liste = await db
    .select(COLONNES_PUBLIQUES)
    .from(utilisateurs)
    .where(ne(utilisateurs.role, "editeur"));
  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "utilisateurs", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(utilisateurSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  if (!validation.donnees.motDePasse) {
    return NextResponse.json(
      { error: "Mot de passe requis à la création" },
      { status: 400 },
    );
  }

  // Comptes "editeur" hors décompte, même périmètre que le GET ci-dessus.
  const [{ valeur: nombreActuel }] = await db
    .select({ valeur: count() })
    .from(utilisateurs)
    .where(ne(utilisateurs.role, "editeur"));
  const decision = evaluerPlafondUtilisateurs(plafondUtilisateurs(), nombreActuel);
  if (!decision.autorise) {
    return NextResponse.json(
      { error: decision.message, raison: decision.raison },
      { status: 409 },
    );
  }

  try {
    const [cree] = await db
      .insert(utilisateurs)
      .values({
        nom: validation.donnees.nom,
        email: validation.donnees.email,
        role: validation.donnees.role,
        actif: validation.donnees.actif ?? true,
        artisteId: validation.donnees.artisteId || null,
        motDePasseHash: hasherMotDePasse(validation.donnees.motDePasse),
      })
      .returning(COLONNES_PUBLIQUES);

    return NextResponse.json(cree, { status: 201 });
  } catch (erreur) {
    if (estViolationUniciteEmail(erreur)) {
      return NextResponse.json(
        { error: "Cet e-mail est déjà utilisé par un autre compte." },
        { status: 409 },
      );
    }
    throw erreur;
  }
}
