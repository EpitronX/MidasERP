import { NextRequest, NextResponse } from "next/server";
import { and, asc, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import { mouvements } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { genererFec } from "@/lib/export-fec";

// Export FEC (Fichier des Écritures Comptables) des mouvements de
// trésorerie sur une période. Réservé à qui a accès en lecture aux
// mouvements (financier), cf. src/lib/autorisation.ts.
//
// Paramètres : debut, fin (AAAA-MM-JJ, bornes incluses) ; apercu=1 pour un
// résumé JSON (comptage, lacunes, équilibre) au lieu du fichier .txt.
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "mouvements", "lecture");
  if (refus) return refus;

  const parametres = request.nextUrl.searchParams;
  const debut = parametres.get("debut");
  const fin = parametres.get("fin");
  const apercu = parametres.get("apercu") === "1";

  const dateValide = /^\d{4}-\d{2}-\d{2}$/;
  if (!debut || !fin || !dateValide.test(debut) || !dateValide.test(fin)) {
    return NextResponse.json(
      { error: "Paramètres debut et fin requis (AAAA-MM-JJ)" },
      { status: 400 },
    );
  }

  const liste = await db
    .select()
    .from(mouvements)
    .where(and(gte(mouvements.date, debut), lte(mouvements.date, fin)))
    .orderBy(asc(mouvements.date));

  const resultat = genererFec(liste, {
    siren: process.env.ASSOCIATION_SIREN,
    dateCloture: fin,
  });

  if (apercu) {
    return NextResponse.json({
      periode: { debut, fin },
      nombreMouvements: liste.length,
      nombreMouvementsExportes: resultat.nombreMouvementsExportes,
      nombreLignesEcritures: resultat.nombreLignes,
      totalDebit: resultat.totalDebit,
      totalCredit: resultat.totalCredit,
      equilibre: resultat.equilibre,
      lacunes: resultat.lacunes,
      sirenConfigure: Boolean(process.env.ASSOCIATION_SIREN),
    });
  }

  return new NextResponse(resultat.contenu, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": `attachment; filename="${resultat.nomFichier}"`,
    },
  });
}
