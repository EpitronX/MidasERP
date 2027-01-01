import { type NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { comptesComptables, cotisations } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { creerAvecAudit } from "@/lib/ecriture-auditee";
import { cotisationSchema, validerCorps } from "@/lib/validation";
import { creerEcritureDepuisCotisation } from "@/lib/ledger";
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
  const refus = verifierDroit(request, "cotisations", "lecture");
  if (refus) return refus;

  const liste = await db.select().from(cotisations);
  return NextResponse.json(liste);
}

async function postCotisation(request: NextRequest) {
  const refus = verifierDroit(request, "cotisations", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(cotisationSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const cree = await creerAvecAudit(request, cotisations, "cotisations", {
    adherentId: d.adherentId,
    annee: d.annee,
    montant: d.montant.toString(),
    datePaiement: d.datePaiement ?? null,
  });

  // Écriture comptable automatique (non validée, non bloquante)
  try {
    const [compteProduitId, compteTresorerieId] = await Promise.all([
      trouverCompteIdParNumero("756000", "756"),
      trouverCompteIdParNumero("512000", "512"),
    ]);
    if (compteProduitId && compteTresorerieId) {
      await creerEcritureDepuisCotisation(cree.id, compteProduitId, compteTresorerieId);
    } else {
      console.error("Écriture ledger ignorée (cotisation) : compte produit/tresorerie introuvable", {
        cotisationId: cree.id,
        compteProduitId,
        compteTresorerieId,
      });
    }
  } catch (erreur) {
    console.error("Écriture ledger échouée (cotisation)", { cotisationId: cree.id, erreur });
  }

  return NextResponse.json(cree, { status: 201 });
}

export const POST = avecIdempotence(postCotisation, { requis: true });
