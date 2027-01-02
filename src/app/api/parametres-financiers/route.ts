import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { parametresFinanciers } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { parametresFinanciersSchema, validerCorps } from "@/lib/validation";
import {
  enregistrerParametresFinanciers,
  obtenirParametresFinanciers,
} from "@/lib/previsionnel-tresorerie";

// Table à une seule ligne (profil d'organisation + taux de réserve
// URSSAF/TVA, voir previsionnel-tresorerie.ts ; et les champs fiscaux par
// profil ajoutés pour l'écran Paramètres > Fiscalité & comptabilité,
// gérés directement ici pour ne pas faire grossir ce module gelé) : voir
// parametresFinanciers dans src/db/schema-metier.ts.
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "parametresFinanciers", "lecture");
  if (refus) return refus;

  const parametres = await obtenirParametresFinanciers();
  return NextResponse.json(parametres);
}

export async function PUT(request: NextRequest) {
  const refus = verifierDroit(request, "parametresFinanciers", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(parametresFinanciersSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  const d = validation.donnees;

  const sauvegardes = await enregistrerParametresFinanciers({
    profilOrganisation: d.profilOrganisation,
    tauxReserveUrssaf: d.tauxReserveUrssaf ?? null,
    tauxReserveTva: d.tauxReserveTva ?? null,
  });

  // Champs fiscaux additifs (onglet Fiscalité & comptabilité) : seuls ceux
  // effectivement envoyés sont mis à jour, pour qu'un enregistrement fait
  // depuis l'onglet Structure & identité (qui n'envoie que profilOrganisation)
  // ne réinitialise jamais ces champs à leurs valeurs par défaut.
  const misAJourFiscal: Partial<typeof parametresFinanciers.$inferInsert> = {};
  if (d.franchiseTva !== undefined) misAJourFiscal.franchiseTva = d.franchiseTva;
  if (d.eligibiliteCerfa !== undefined) misAJourFiscal.eligibiliteCerfa = d.eligibiliteCerfa;
  if (d.exerciceDebut !== undefined) misAJourFiscal.exerciceDebut = d.exerciceDebut || null;
  if (d.exerciceFin !== undefined) misAJourFiscal.exerciceFin = d.exerciceFin || null;
  if (d.tvaMultiTaux !== undefined) misAJourFiscal.tvaMultiTaux = d.tvaMultiTaux;
  if (d.tvaExigibiliteEncaissement !== undefined) {
    misAJourFiscal.tvaExigibiliteEncaissement = d.tvaExigibiliteEncaissement;
  }

  if (Object.keys(misAJourFiscal).length === 0) {
    return NextResponse.json(sauvegardes);
  }

  const [avecFiscalite] = await db
    .update(parametresFinanciers)
    .set(misAJourFiscal)
    .where(eq(parametresFinanciers.id, sauvegardes.id))
    .returning();

  return NextResponse.json(avecFiscalite);
}
