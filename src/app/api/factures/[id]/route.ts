import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { factures } from "@/db/schema-metier";
import { verifierDroit, obtenirSession } from "@/lib/autorisation";
import { factureSchema, validerCorps } from "@/lib/validation";
import { calculerMontantsFacture } from "@/lib/facturation";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "factures", "lecture");
  if (refus) return refus;

  const { id } = await params;
  const [facture] = await db
    .select()
    .from(factures)
    .where(eq(factures.id, id))
    .limit(1);

  if (!facture) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }
  return NextResponse.json(facture);
}

// Verrouillage comptable (D4) : une facture "validee" ou "avoir" ne se
// modifie jamais. Seul un brouillon reste éditable.
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "factures", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const [existante] = await db
    .select()
    .from(factures)
    .where(eq(factures.id, id))
    .limit(1);
  if (!existante) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }
  if (existante.statut !== "brouillon") {
    return NextResponse.json(
      {
        error:
          "Cette facture est verrouillée (validée ou avoir) : créez un avoir pour la corriger.",
      },
      { status: 409 },
    );
  }

  const validation = validerCorps(factureSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const tauxTva = d.tauxTva ?? Number(existante.tauxTva);
  const montants = calculerMontantsFacture(d.lignes, tauxTva);

  const [mis_a_jour] = await db
    .update(factures)
    .set({
      contactId: d.contactId ?? null,
      evenementId: d.evenementId ?? null,
      lignes: d.lignes,
      tauxTva: String(tauxTva),
      dateEcheance: d.dateEcheance ?? null,
      ...montants,
    })
    .where(eq(factures.id, id))
    .returning();

  return NextResponse.json(mis_a_jour);
}

// Un brouillon n'a pas de numéro légal : le supprimer est sans
// conséquence comptable. Une facture validée ou un avoir refuse toujours
// la suppression (409), quel que soit le droit de l'appelant : voir la
// note "jamais de suppression" du cadrage projet.
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "factures", "suppression");
  if (refus) return refus;

  const { id } = await params;
  const [existante] = await db
    .select()
    .from(factures)
    .where(eq(factures.id, id))
    .limit(1);
  if (!existante) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }
  if (existante.statut !== "brouillon") {
    return NextResponse.json(
      {
        error:
          "Une facture validée ou un avoir ne se supprime jamais : émettez un avoir pour l'annuler.",
      },
      { status: 409 },
    );
  }

  await db.delete(factures).where(eq(factures.id, id));
  return new NextResponse(null, { status: 204 });
}

// Utilisé par valider/avoir (routes voisines) pour journaliser qui agit ;
// exporté ici pour éviter de dupliquer la lecture de session.
export function utilisateurConnecteId(request: NextRequest): string | null {
  return obtenirSession(request)?.userId ?? null;
}
