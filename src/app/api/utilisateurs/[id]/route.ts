import { NextRequest, NextResponse } from "next/server";
import { and, count, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { utilisateurs } from "@/db/schema-metier";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import { idSchema, lireCorps, utilisateurSchema, validerCorps } from "@/lib/validation";
import { hasherMotDePasse } from "@/lib/auth";
import { estViolationUniciteEmail } from "@/lib/api";

const COLONNES_PUBLIQUES = {
  id: utilisateurs.id,
  nom: utilisateurs.nom,
  email: utilisateurs.email,
  role: utilisateurs.role,
  actif: utilisateurs.actif,
  artisteId: utilisateurs.artisteId,
  createdAt: utilisateurs.createdAt,
};

// Combien d'administrateurs actifs restent, hors le compte visé.
async function nombreAdministrateursRestants(idExclu: string) {
  const [{ valeur }] = await db
    .select({ valeur: count() })
    .from(utilisateurs)
    .where(
      and(
        eq(utilisateurs.role, "administrateur"),
        eq(utilisateurs.actif, true),
        ne(utilisateurs.id, idExclu),
      ),
    );
  return valeur;
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "utilisateurs", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const idValide = idSchema.safeParse(id);
  if (!idValide.success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }

  // Comptes "editeur" (équipe MIDAS) hors de cet écran : jamais modifiables
  // depuis l'application (voir creer-editeur.ts).
  const [existant] = await db
    .select({ role: utilisateurs.role })
    .from(utilisateurs)
    .where(eq(utilisateurs.id, id))
    .limit(1);
  if (!existant || existant.role === "editeur") {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }

  const validation = validerCorps(utilisateurSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const retireAdministration =
    validation.donnees.role !== "administrateur" ||
    validation.donnees.actif === false;

  if (retireAdministration && (await nombreAdministrateursRestants(id)) === 0) {
    return NextResponse.json(
      {
        error:
          "Impossible : il doit rester au moins un administrateur actif.",
      },
      { status: 409 },
    );
  }

  try {
    const [mis_a_jour] = await db
      .update(utilisateurs)
      .set({
        nom: validation.donnees.nom,
        email: validation.donnees.email,
        role: validation.donnees.role,
        actif: validation.donnees.actif ?? true,
        artisteId: validation.donnees.artisteId || null,
        ...(validation.donnees.motDePasse
          ? { motDePasseHash: hasherMotDePasse(validation.donnees.motDePasse) }
          : {}),
      })
      .where(eq(utilisateurs.id, id))
      .returning(COLONNES_PUBLIQUES);

    if (!mis_a_jour) {
      return NextResponse.json({ error: "Introuvable" }, { status: 404 });
    }

    return NextResponse.json(mis_a_jour);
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

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "utilisateurs", "suppression");
  if (refus) return refus;

  const { id } = await params;

  const idValide = idSchema.safeParse(id);
  if (!idValide.success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }

  // Comptes "editeur" (équipe MIDAS) hors de cet écran : jamais
  // supprimables depuis l'application (voir creer-editeur.ts).
  const [cibleRole] = await db
    .select({ role: utilisateurs.role })
    .from(utilisateurs)
    .where(eq(utilisateurs.id, id))
    .limit(1);
  if (!cibleRole || cibleRole.role === "editeur") {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const session = obtenirSession(request);
  if (session?.userId === id) {
    return NextResponse.json(
      { error: "Impossible de supprimer votre propre compte." },
      { status: 409 },
    );
  }

  if ((await nombreAdministrateursRestants(id)) === 0) {
    const [cible] = await db
      .select({ role: utilisateurs.role, actif: utilisateurs.actif })
      .from(utilisateurs)
      .where(eq(utilisateurs.id, id))
      .limit(1);
    if (cible?.role === "administrateur" && cible.actif) {
      return NextResponse.json(
        {
          error:
            "Impossible : il doit rester au moins un administrateur actif.",
        },
        { status: 409 },
      );
    }
  }

  const [supprime] = await db
    .delete(utilisateurs)
    .where(eq(utilisateurs.id, id))
    .returning();

  if (!supprime) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return new NextResponse(null, { status: 204 });
}
