import { NextRequest, NextResponse } from "next/server";
import { gte, lte, and } from "drizzle-orm";
import { db } from "@/db";
import { mouvements, parametresOrganisation } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { genererLivreRecettes, genererLivreRecettesCsv } from "@/lib/livre-recettes";
import { calculerCotisationsUrssaf } from "@/lib/urssaf";
import { evaluerSeuilsAutoEntrepreneur } from "@/lib/plafond-auto-entrepreneur";
import type { ActiviteAutoEntrepreneur } from "@/lib/urssaf";

// Livre des recettes chronologique + cotisations URSSAF de l'année civile
// demandée (auto-entrepreneur). `format=csv` télécharge le fichier,
// l'appel par défaut renvoie un JSON (aperçu + alertes de seuil) pour
// l'écran /livre-recettes.
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "mouvements", "lecture");
  if (refus) return refus;

  const parametres = request.nextUrl.searchParams;
  const annee = Number(parametres.get("annee") ?? new Date().getFullYear());
  if (!Number.isInteger(annee) || annee < 2000 || annee > 2100) {
    return NextResponse.json({ error: "Année invalide" }, { status: 400 });
  }

  const liste = await db
    .select()
    .from(mouvements)
    .where(
      and(
        gte(mouvements.date, `${annee}-01-01`),
        lte(mouvements.date, `${annee}-12-31`),
      ),
    );

  const resultat = genererLivreRecettes(liste, annee);

  if (parametres.get("format") === "csv") {
    return new NextResponse(genererLivreRecettesCsv(resultat), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="livre-recettes-${annee}.csv"`,
      },
    });
  }

  const [organisation] = await db.select().from(parametresOrganisation).limit(1);
  const activite = (organisation?.activiteAutoEntrepreneur ??
    "prestations_bic") as ActiviteAutoEntrepreneur;
  const totalAnnuel = Number(resultat.totalAnnuel);

  return NextResponse.json({
    annee,
    lignes: resultat.lignes,
    totalAnnuel: resultat.totalAnnuel,
    cotisationsUrssaf: calculerCotisationsUrssaf(totalAnnuel, activite),
    seuils: evaluerSeuilsAutoEntrepreneur(totalAnnuel, activite),
  });
}
