import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { contactsConfiance, utilisateurs } from "@/db/schema-metier";
import { verifierDroit, obtenirSession } from "@/lib/autorisation";
import { contactConfianceSchema, validerCorps } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "contactsConfiance", "lecture");
  if (refus) return refus;

  const session = obtenirSession(request)!;

  const liste = await db
    .select({
      id: contactsConfiance.id,
      contactUtilisateurId: contactsConfiance.contactUtilisateurId,
      contactNom: utilisateurs.nom,
      delaiCarenceHeures: contactsConfiance.delaiCarenceHeures,
      actif: contactsConfiance.actif,
      createdAt: contactsConfiance.createdAt,
    })
    .from(contactsConfiance)
    .innerJoin(utilisateurs, eq(contactsConfiance.contactUtilisateurId, utilisateurs.id))
    .where(eq(contactsConfiance.titulaireId, session.userId))
    .orderBy(desc(contactsConfiance.createdAt));

  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "contactsConfiance", "ecriture");
  if (refus) return refus;

  const session = obtenirSession(request)!;

  const validation = validerCorps(contactConfianceSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;

  if (d.contactUtilisateurId === session.userId) {
    return NextResponse.json(
      { error: "Le tiers de confiance ne peut pas être vous-même." },
      { status: 400 },
    );
  }

  const [cree] = await db
    .insert(contactsConfiance)
    .values({
      titulaireId: session.userId,
      contactUtilisateurId: d.contactUtilisateurId,
      delaiCarenceHeures: d.delaiCarenceHeures ?? 72,
      actif: d.actif ?? true,
    })
    .returning();

  return NextResponse.json(cree, { status: 201 });
}
