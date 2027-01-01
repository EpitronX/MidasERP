import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { comptesComptables, dons } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { donSchema, lireCorps, validerCorps } from "@/lib/validation";
import { creerEcritureDepuisDon } from "@/lib/ledger";
import { avecIdempotence } from "@/lib/idempotence";

async function trouverCompteIdParNumero(...numeros: string[]): Promise<string | null> {
  for (const numero of numeros) {
    const [compte] = await db
      .select({ id: comptesComptables.id })
      .from(comptesComptables)
      .where(eq(comptesComptables.numero, numero))
      .limit(1);
    if (compte) return compte.id;
  }
  return null;
}

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "dons", "lecture");
  if (refus) return refus;

  const liste = await db.select().from(dons);
  return NextResponse.json(liste);
}

async function postDon(request: NextRequest) {
  const refus = verifierDroit(request, "dons", "ecriture");
  if (refus) return refus;

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }

  const validation = validerCorps(donSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const [cree] = await db
    .insert(dons)
    .values({
      donateurId: d.donateurId || null,
      montant: d.montant.toString(),
      dateDon: d.dateDon || null,
      commentaire: d.commentaire || null,
    })
    .returning();

  // Écriture comptable automatique (non validée, non bloquante)
  try {
    const [compteProduitId, compteTresorerieId] = await Promise.all([
      trouverCompteIdParNumero("758000", "758"),
      trouverCompteIdParNumero("512000", "512"),
    ]);
    if (compteProduitId && compteTresorerieId) {
      await creerEcritureDepuisDon(cree.id, compteProduitId, compteTresorerieId);
    } else {
      console.error("Écriture ledger ignorée (don) : compte produit/tresorerie introuvable", {
        donId: cree.id,
        compteProduitId,
        compteTresorerieId,
      });
    }
  } catch (erreur) {
    console.error("Écriture ledger échouée (don)", { donId: cree.id, erreur });
  }

  return NextResponse.json(cree, { status: 201 });
}

export const POST = avecIdempotence(postDon, { requis: true });
