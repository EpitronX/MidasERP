import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq, gte, lte, inArray } from "drizzle-orm";
import { db } from "@/db";
import { mouvements, factures, contacts } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { genererFec, type FactureExportFec } from "@/lib/export-fec";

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

  // Journal ventes (PME au réel) : factures validées ou avoirs émis dans
  // la période, sur leur date d'émission (voir genererFec).
  const facturesBrutes = await db
    .select({
      id: factures.id,
      numero: factures.numero,
      statut: factures.statut,
      dateEmission: factures.dateEmission,
      montantHt: factures.montantHt,
      montantTva: factures.montantTva,
      montantTtc: factures.montantTtc,
      contactNom: contacts.nom,
    })
    .from(factures)
    .leftJoin(contacts, eq(factures.contactId, contacts.id))
    .where(
      and(
        inArray(factures.statut, ["validee", "avoir"]),
        gte(factures.dateEmission, debut),
        lte(factures.dateEmission, fin),
      ),
    );

  const facturesExport: FactureExportFec[] = facturesBrutes
    .filter((f) => f.numero && f.dateEmission)
    .map((f) => ({
      id: f.id,
      numero: f.numero as string,
      statut: f.statut as "validee" | "avoir",
      dateEmission: f.dateEmission as string,
      montantHt: f.montantHt ?? "0",
      montantTva: f.montantTva ?? "0",
      montantTtc: f.montantTtc ?? "0",
      contactNom: f.contactNom,
    }));

  const resultat = genererFec(
    liste,
    { siren: process.env.ASSOCIATION_SIREN, dateCloture: fin },
    facturesExport,
  );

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
