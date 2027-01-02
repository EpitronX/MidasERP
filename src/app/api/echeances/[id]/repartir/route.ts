import path from "path";
import { mkdir, writeFile } from "fs/promises";
import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { echeances, echeancesRepartitions, documents } from "@/db/schema-metier";
import { verifierDroit, obtenirSession } from "@/lib/autorisation";
import { repartitionEcheanceSchema, validerCorps } from "@/lib/validation";
import { DOSSIER_DOCUMENTS } from "@/lib/documents-stockage";
import { gedActive } from "@/lib/ged-activation";
import { genererFacturePdf } from "@/lib/facture-pdf";

function versNombre(valeur: string | number | null): number {
  if (valeur === null) return 0;
  return typeof valeur === "number" ? valeur : Number(valeur) || 0;
}

// Ventile le montant d'une échéance entre plusieurs payeurs (Co-facturation
// & répartition multi-payeurs) : vérifie que la somme des montants
// correspond au montant de l'échéance (à l'euro près, cf. règle "pas de
// calcul au centime"), puis crée une ligne echeances_repartitions par
// payeur, avec sa facture PDF générée si demandé (voir
// src/lib/facture-pdf.ts). Additif : ne modifie jamais l'échéance
// d'origine.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "echeancesRepartitions", "ecriture");
  if (refus) return refus;
  const session = obtenirSession(request);

  const { id } = await params;
  const [echeance] = await db
    .select()
    .from(echeances)
    .where(eq(echeances.id, id))
    .limit(1);
  if (!echeance) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const validation = validerCorps(repartitionEcheanceSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const { lignes } = validation.donnees;
  const sommeMontants = lignes.reduce((acc, l) => acc + l.montant, 0);
  const montantEcheance = versNombre(echeance.montant);

  if (Math.round(sommeMontants) !== Math.round(montantEcheance)) {
    return NextResponse.json(
      {
        error: `La somme des montants (${Math.round(sommeMontants)} €) ne correspond pas au montant de l'échéance (${Math.round(montantEcheance)} €).`,
      },
      { status: 400 },
    );
  }

  const demandeFactures = lignes.some((l) => l.genererFacture);
  if (demandeFactures && !(await gedActive())) {
    return NextResponse.json(
      {
        error:
          "La génération de factures distinctes nécessite la GED (palier Pro/Custom). Décochez \"Facture\" pour enregistrer la répartition sans génération de document.",
        raison: "module_non_active",
      },
      { status: 403 },
    );
  }

  await mkdir(DOSSIER_DOCUMENTS, { recursive: true });
  const repartitionsCreees = [];

  for (const ligne of lignes) {
    let documentFactureId: string | null = null;

    if (ligne.genererFacture) {
      const pdf = await genererFacturePdf({
        libelleEcheance: echeance.libelle,
        payeurNom: ligne.payeurNom,
        montant: ligne.montant,
        dateEcheance: echeance.dateEcheance,
      });
      const nomFichier = `${randomUUID()}.pdf`;
      await writeFile(path.join(DOSSIER_DOCUMENTS, nomFichier), pdf);

      const [documentCree] = await db
        .insert(documents)
        .values({
          nom: `Facture ${echeance.libelle} — ${ligne.payeurNom}`,
          nomOriginal: `facture-${ligne.payeurNom}.pdf`,
          typeDocument: "facture",
          dateDocument: echeance.dateEcheance,
          description: `Répartition de l'échéance "${echeance.libelle}"`,
          cheminFichier: nomFichier,
          typeMime: "application/pdf",
          tailleOctets: pdf.length,
          creeParId: session?.userId ?? null,
        })
        .returning();
      documentFactureId = documentCree.id;
    }

    const [repartition] = await db
      .insert(echeancesRepartitions)
      .values({
        echeanceId: echeance.id,
        payeurNom: ligne.payeurNom,
        payeurContactId: ligne.payeurContactId ?? null,
        pourcentage: ligne.pourcentage?.toString() ?? null,
        montant: ligne.montant.toString(),
        documentFactureId,
      })
      .returning();
    repartitionsCreees.push(repartition);
  }

  return NextResponse.json({ repartitions: repartitionsCreees }, { status: 201 });
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "echeancesRepartitions", "lecture");
  if (refus) return refus;

  const { id } = await params;
  const liste = await db
    .select()
    .from(echeancesRepartitions)
    .where(eq(echeancesRepartitions.echeanceId, id));

  return NextResponse.json(liste);
}
