import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { connecteursProspection } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { connecteurProspectionSchema, validerCorps } from "@/lib/validation";
import { chiffrerSecret } from "@/lib/connecteurs-prospection";

// Ne renvoie jamais le secret, même chiffré : seulement de quoi afficher
// l'état de connexion (D1 à D3).
function masquer(connecteur: typeof connecteursProspection.$inferSelect) {
  const reste: Partial<typeof connecteur> = { ...connecteur };
  delete reste.secretChiffre;
  return reste;
}

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "connecteursProspection", "lecture");
  if (refus) return refus;

  const liste = await db.select().from(connecteursProspection);
  return NextResponse.json(liste.map(masquer));
}

// Connexion ou reconnexion d'un canal (un seul compte par canal, voir
// contrainte unique(canal) dans le schéma) : upsert par canal.
export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "connecteursProspection", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(
    connecteurProspectionSchema,
    await request.json(),
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const { canal, fournisseur, compteLabel, secret } = validation.donnees;

  const [connecteur] = await db
    .insert(connecteursProspection)
    .values({
      canal,
      fournisseur: fournisseur ?? null,
      compteLabel,
      secretChiffre: chiffrerSecret(secret),
      connecte: true,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: connecteursProspection.canal,
      set: {
        fournisseur: fournisseur ?? null,
        compteLabel,
        secretChiffre: chiffrerSecret(secret),
        connecte: true,
        updatedAt: new Date(),
      },
    })
    .returning();

  return NextResponse.json(masquer(connecteur), { status: 201 });
}
