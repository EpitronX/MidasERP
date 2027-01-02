import { calculerVigieLiquidite } from "@/lib/vigie-liquidite";

export const dynamic = "force-dynamic";

export default async function VigieLiquiditePage() {
  const alertes = await calculerVigieLiquidite();

  return (
    <main>
      <h1>Vigie de liquidité</h1>
      <p>
        Échéances sortantes à 7 jours comparées au dernier solde relevé de
        chaque compte. Saisissez les soldes depuis{" "}
        <a href="/comptes-bancaires">Comptes bancaires</a>.
      </p>
      <table>
        <thead>
          <tr>
            <th>Compte</th>
            <th>Dernier solde relevé</th>
            <th>Échéances à 7 jours</th>
            <th>Risque de découvert</th>
            <th>Virement suggéré</th>
          </tr>
        </thead>
        <tbody>
          {alertes.map((a) => (
            <tr key={a.compteId}>
              <td>{a.compteNom}</td>
              <td>
                {a.dernierSolde !== null
                  ? `${a.dernierSolde} € (${a.dernierSoldeDate})`
                  : "Aucun solde saisi"}
              </td>
              <td>{a.totalEcheancesJ7} €</td>
              <td>
                {a.risqueDecouvert ? (
                  <strong className="badge--alerte">Oui</strong>
                ) : (
                  <span className="badge--ok">Non</span>
                )}
              </td>
              <td>
                {a.montantSuggereATransferer !== null
                  ? `${a.montantSuggereATransferer} €${
                      a.compteReserveNom ? ` depuis ${a.compteReserveNom}` : ""
                    }`
                  : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
