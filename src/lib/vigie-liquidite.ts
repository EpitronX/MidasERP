// Vigie de liquidité multi-comptes (choix D4 : soldes saisis manuellement,
// pas de connexion bancaire automatique). Compare, pour chaque compte actif,
// la somme des échéances sortantes à J+7 face à son dernier solde relevé,
// et suggère un virement depuis le compte de réserve en cas de risque de
// découvert.
import { and, desc, eq, gte, isNotNull, lte } from "drizzle-orm";
import { db } from "@/db";
import {
  comptesBancaires,
  echeances,
  soldesComptesBancaires,
} from "@/db/schema-metier";

const HORIZON_JOURS = 7;

export type AlerteLiquidite = {
  compteId: string;
  compteNom: string;
  dernierSolde: number | null;
  dernierSoldeDate: string | null;
  totalEcheancesJ7: number;
  risqueDecouvert: boolean;
  montantSuggereATransferer: number | null;
  compteReserveNom: string | null;
};

export async function calculerVigieLiquidite(): Promise<AlerteLiquidite[]> {
  const comptes = await db
    .select()
    .from(comptesBancaires)
    .where(eq(comptesBancaires.actif, true));

  const compteReserve = comptes.find((c) => c.estCompteReserve);

  const aujourdhui = new Date();
  const horizon = new Date(
    aujourdhui.getTime() + HORIZON_JOURS * 24 * 60 * 60 * 1000,
  );
  const aujourdhuiIso = aujourdhui.toISOString().slice(0, 10);
  const horizonIso = horizon.toISOString().slice(0, 10);

  const resultats: AlerteLiquidite[] = [];

  for (const compte of comptes) {
    const [dernierSolde] = await db
      .select()
      .from(soldesComptesBancaires)
      .where(eq(soldesComptesBancaires.compteId, compte.id))
      .orderBy(desc(soldesComptesBancaires.date))
      .limit(1);

    const echeancesJ7 = await db
      .select()
      .from(echeances)
      .where(
        and(
          eq(echeances.compteBancaireId, compte.id),
          isNotNull(echeances.montant),
          gte(echeances.dateEcheance, aujourdhuiIso),
          lte(echeances.dateEcheance, horizonIso),
        ),
      );

    const totalEcheancesJ7 = echeancesJ7.reduce(
      (total, e) => total + Number(e.montant ?? 0),
      0,
    );

    const solde = dernierSolde ? Number(dernierSolde.solde) : null;
    const risqueDecouvert = solde !== null && solde - totalEcheancesJ7 < 0;

    resultats.push({
      compteId: compte.id,
      compteNom: compte.nom,
      dernierSolde: solde,
      dernierSoldeDate: dernierSolde?.date ?? null,
      totalEcheancesJ7,
      risqueDecouvert,
      montantSuggereATransferer:
        risqueDecouvert && solde !== null
          ? Math.round((totalEcheancesJ7 - solde) * 100) / 100
          : null,
      compteReserveNom:
        risqueDecouvert && compteReserve && compteReserve.id !== compte.id
          ? compteReserve.nom
          : null,
    });
  }

  return resultats.sort((a, b) => Number(b.risqueDecouvert) - Number(a.risqueDecouvert));
}
