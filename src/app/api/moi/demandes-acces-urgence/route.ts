import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, or } from "drizzle-orm";
import { db } from "@/db";
import { contactsConfiance, demandesAccesUrgence, utilisateurs } from "@/db/schema-metier";
import { obtenirSession } from "@/lib/autorisation";
import { declencherDemandeAccesUrgence } from "@/lib/acces-urgence";

// Libre-service : les demandes où l'utilisateur connecté est soit le
// titulaire, soit le tiers de confiance déclencheur. Pas de droit
// table-wide dédié (même logique que /mes-evenements pour le rôle
// artiste) : chacun ne voit que ce qui le concerne.
export async function GET(request: NextRequest) {
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const liste = await db
    .select({
      id: demandesAccesUrgence.id,
      statut: demandesAccesUrgence.statut,
      declencheeLe: demandesAccesUrgence.declencheeLe,
      expireCarenceLe: demandesAccesUrgence.expireCarenceLe,
      activeeLe: demandesAccesUrgence.activeeLe,
      finLe: demandesAccesUrgence.finLe,
      roleDelegue: demandesAccesUrgence.roleDelegue,
      titulaireId: contactsConfiance.titulaireId,
      contactUtilisateurId: contactsConfiance.contactUtilisateurId,
    })
    .from(demandesAccesUrgence)
    .innerJoin(
      contactsConfiance,
      eq(demandesAccesUrgence.contactConfianceId, contactsConfiance.id),
    )
    .where(
      or(
        eq(contactsConfiance.titulaireId, session.userId),
        eq(contactsConfiance.contactUtilisateurId, session.userId),
      ),
    )
    .orderBy(desc(demandesAccesUrgence.declencheeLe));

  // Comptes dont l'utilisateur connecté est le tiers de confiance désigné :
  // il peut déclencher une demande pour chacun d'eux.
  const designations = await db
    .select({
      contactConfianceId: contactsConfiance.id,
      titulaireNom: utilisateurs.nom,
    })
    .from(contactsConfiance)
    .innerJoin(utilisateurs, eq(contactsConfiance.titulaireId, utilisateurs.id))
    .where(
      and(
        eq(contactsConfiance.contactUtilisateurId, session.userId),
        eq(contactsConfiance.actif, true),
      ),
    );

  return NextResponse.json({
    moiId: session.userId,
    demandes: liste,
    designations,
  });
}

export async function POST(request: NextRequest) {
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    contactConfianceId?: string;
  };
  if (!body.contactConfianceId) {
    return NextResponse.json({ error: "contactConfianceId requis" }, { status: 400 });
  }

  const [contact] = await db
    .select()
    .from(contactsConfiance)
    .where(
      and(
        eq(contactsConfiance.id, body.contactConfianceId),
        eq(contactsConfiance.contactUtilisateurId, session.userId),
        eq(contactsConfiance.actif, true),
      ),
    )
    .limit(1);

  if (!contact) {
    return NextResponse.json(
      { error: "Vous n'êtes pas le tiers de confiance désigné pour ce compte." },
      { status: 403 },
    );
  }

  const demande = await declencherDemandeAccesUrgence(body.contactConfianceId);
  if (!demande) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(demande, { status: 201 });
}
