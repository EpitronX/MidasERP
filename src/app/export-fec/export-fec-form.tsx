"use client";

import { useState } from "react";

type Apercu = {
  periode: { debut: string; fin: string };
  nombreMouvements: number;
  nombreMouvementsExportes: number;
  nombreLignesEcritures: number;
  totalDebit: string;
  totalCredit: string;
  equilibre: boolean;
  sirenConfigure: boolean;
  lacunes: {
    mouvementId: string;
    date: string;
    poste: string;
    motif: "compte_manquant" | "sens_non_reconnu" | "montant_invalide";
  }[];
};

const LIBELLES_MOTIF: Record<Apercu["lacunes"][number]["motif"], string> = {
  compte_manquant: "Numéro de compte comptable manquant",
  sens_non_reconnu: "Sens (entrée/sortie) non reconnu",
  montant_invalide: "Montant invalide ou nul",
};

export default function ExportFecForm() {
  const premierJourAnnee = `${new Date().getFullYear()}-01-01`;
  const aujourdHui = new Date().toISOString().slice(0, 10);

  const [debut, setDebut] = useState(premierJourAnnee);
  const [fin, setFin] = useState(aujourdHui);
  const [apercu, setApercu] = useState<Apercu | null>(null);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function chargerApercu() {
    setChargement(true);
    setErreur(null);
    try {
      const reponse = await fetch(
        `/api/export-fec?debut=${debut}&fin=${fin}&apercu=1`,
      );
      if (!reponse.ok) {
        setErreur("Impossible de générer l'aperçu.");
        return;
      }
      setApercu(await reponse.json());
    } finally {
      setChargement(false);
    }
  }

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          chargerApercu();
        }}
      >
        <label>
          Début de période
          <input
            type="date"
            value={debut}
            onChange={(e) => setDebut(e.target.value)}
            required
          />
        </label>
        <label>
          Fin de période (date de clôture retenue pour le nom du fichier)
          <input
            type="date"
            value={fin}
            onChange={(e) => setFin(e.target.value)}
            required
          />
        </label>
        <button type="submit" disabled={chargement}>
          Vérifier avant export
        </button>
      </form>

      {apercu && (
        <section>
          <h2>Aperçu de l&apos;export</h2>
          <p>
            {apercu.nombreMouvementsExportes} mouvement(s) exportable(s) sur{" "}
            {apercu.nombreMouvements} sur la période.
          </p>
          <p>
            Total débit : {apercu.totalDebit} € — Total crédit :{" "}
            {apercu.totalCredit} €{" "}
            {apercu.equilibre
              ? "(équilibré)"
              : "(écart : ne pas exporter en l'état)"}
          </p>
          {!apercu.sirenConfigure && (
            <p role="alert">
              Numéro SIREN de l&apos;association non configuré
              (ASSOCIATION_SIREN) : le nom du fichier ne sera pas conforme à
              la norme tant qu&apos;il n&apos;est pas renseigné.
            </p>
          )}

          {apercu.lacunes.length > 0 && (
            <>
              <h3>
                {apercu.lacunes.length} mouvement(s) à compléter avant export
              </h3>
              <table>
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Poste</th>
                    <th scope="col">Lacune</th>
                  </tr>
                </thead>
                <tbody>
                  {apercu.lacunes.map((lacune) => (
                    <tr key={lacune.mouvementId}>
                      <td>{lacune.date}</td>
                      <td>{lacune.poste}</td>
                      <td>{LIBELLES_MOTIF[lacune.motif]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}

          <p>
            <a
              href={`/api/export-fec?debut=${debut}&fin=${fin}`}
              download
            >
              Télécharger le fichier FEC
            </a>{" "}
            (les mouvements listés ci-dessus en seront absents tant qu&apos;ils
            ne sont pas complétés).
          </p>
        </section>
      )}
      {erreur && <p role="alert">{erreur}</p>}
    </div>
  );
}
