import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { factures } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { factureAvoirSchema, validerCorps } from "@/lib/validation";
import { calculerMontantsFacture, prochainNumeroFacture } from "@/lib/facturation";
import { depasseSeuil, obtenirSeuilActif, creerDemandeApprobation } from "@/lib/approbation";
import { utilisateurConnecteId } from "../route";

// Émet un avoir annulant une facture "validee" (D4) : seule façon de
// corriger ou annuler une facture verrouillée. Numéro affecté
// immédiatement (série "avoir"), lui aussi définitif.
//
// Approbation par seuil (D2, étendue aux avoirs) : un avoir dont le
// montant TTC dépasse le seuil configuré est intercepté ici et transformé
// en demande en attente (voir src/lib/approbation.ts) ; le numéro n'est
// affecté qu'à l'approbation effective, jamais avant.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "factures", "ecriture");
  if (refus) return refus;

  const { id } = await params;
  const [origine] = await db
    .select()
    .from(factures)
    .where(eq(factures.id, id))
    .limit(1);

  if (!origine) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }
  if (origine.statut !== "validee") {
    return NextResponse.json(
      { error: "Seule une facture validée peut recevoir un avoir." },
      { status: 409 },
    );
  }

  const validation = validerCorps(factureAvoirSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  // Avoir total par défaut (mêmes lignes que la facture d'origine) ; des
  // lignes propres permettent un avoir partiel.
  const lignes = validation.donnees.lignes ?? origine.lignes;
  const tauxTva = Number(origine.tauxTva);
  const montants = calculerMontantsFacture(
    lignes as { libelle: string; quantite: number; prixUnitaireHt: number }[],
    tauxTva,
  );

  const seuil = await obtenirSeuilActif();
  if (depasseSeuil(Number(montants.montantTtc), seuil)) {
    const demande = await creerDemandeApprobation(
      "avoir_facture",
      Number(montants.montantTtc),
      {
        factureOrigineId: origine.id,
        contactId: origine.contactId,
        evenementId: origine.evenementId,
        lignes,
        tauxTva,
        motif: validation.donnees.motif,
        creeParId: utilisateurConnecteId(request),
      },
      utilisateurConnecteId(request) ?? null,
    );
    return NextResponse.json(demande, { status: 202 });
  }

  const maintenant = new Date();
  const numero = await prochainNumeroFacture("avoir", maintenant.getFullYear());

  const [avoir] = await db
    .insert(factures)
    .values({
      statut: "avoir",
      numero,
      contactId: origine.contactId,
      evenementId: origine.evenementId,
      lignes,
      tauxTva: String(tauxTva),
      ...montants,
      dateEmission: maintenant.toISOString().slice(0, 10),
      factureOrigineId: origine.id,
      motifAvoir: validation.donnees.motif,
      creeParId: utilisateurConnecteId(request),
      valideeParId: utilisateurConnecteId(request),
      valideeLe: maintenant,
    })
    .returning();

  return NextResponse.json(avoir, { status: 201 });
}
