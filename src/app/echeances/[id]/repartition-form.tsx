"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useGrilleClavier } from "@/components/grille-saisie-lignes";

type LigneRepartition = {
  payeurNom: string;
  pourcentage: string;
  montant: string;
  genererFacture: boolean;
};

function ligneVide(): LigneRepartition {
  return { payeurNom: "", pourcentage: "", montant: "", genererFacture: true };
}

// Répartition d'une échéance entre plusieurs payeurs (Co-facturation &
// répartition multi-payeurs) : grille de saisie rapide au clavier
// (Tab cellule suivante, Entrée nouvelle ligne, Alt+↑/↓ réorganisation),
// voir useGrilleClavier. La somme des montants doit correspondre au
// montant de l'échéance (vérifié aussi côté serveur).
export default function RepartitionForm({
  echeanceId,
  montantEcheance,
}: {
  echeanceId: string;
  montantEcheance: number;
}) {
  const router = useRouter();
  const [lignes, setLignes] = useState<LigneRepartition[]>([
    ligneVide(),
    ligneVide(),
  ]);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [succes, setSucces] = useState<string | null>(null);
  const { conteneurRef, surTouche } = useGrilleClavier(lignes, setLignes, ligneVide);

  const NOMBRE_COLONNES = 3;
  const sommeMontants = lignes.reduce((acc, l) => acc + (Number(l.montant) || 0), 0);

  function majLigne(index: number, champ: keyof LigneRepartition, valeur: string | boolean) {
    const nouvelles = [...lignes];
    nouvelles[index] = { ...nouvelles[index], [champ]: valeur };
    setLignes(nouvelles);
  }

  function ajouterLigne() {
    setLignes([...lignes, ligneVide()]);
  }

  function retirerLigne(index: number) {
    if (lignes.length <= 2) return;
    setLignes(lignes.filter((_, i) => i !== index));
  }

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);
    setSucces(null);

    if (Math.round(sommeMontants) !== Math.round(montantEcheance)) {
      setErreur(
        `La somme des montants (${Math.round(sommeMontants)} €) doit correspondre au montant de l'échéance (${Math.round(montantEcheance)} €).`,
      );
      return;
    }

    setEnCours(true);
    try {
      const reponse = await fetch(`/api/echeances/${echeanceId}/repartir`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lignes: lignes.map((l) => ({
            payeurNom: l.payeurNom,
            pourcentage: l.pourcentage ? Number(l.pourcentage) : null,
            montant: Number(l.montant),
            genererFacture: l.genererFacture,
          })),
        }),
      });
      const corps = await reponse.json();
      if (!reponse.ok) {
        setErreur(corps.error ?? "Échec de la répartition");
        return;
      }
      setSucces(`Répartition enregistrée (${corps.repartitions.length} payeurs).`);
      router.refresh();
    } finally {
      setEnCours(false);
    }
  }

  return (
    <section>
      <h2>Répartir la facture</h2>
      <form onSubmit={soumettre}>
        <table ref={conteneurRef}>
          <thead>
            <tr>
              <th>Payeur</th>
              <th>% (facultatif)</th>
              <th>Montant (€)</th>
              <th>Facture</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {lignes.map((ligne, ligneIndex) => (
              <tr key={ligneIndex}>
                <td>
                  <input
                    data-ligne={ligneIndex}
                    data-colonne={0}
                    value={ligne.payeurNom}
                    onChange={(e) => majLigne(ligneIndex, "payeurNom", e.target.value)}
                    onKeyDown={(e) => surTouche(e, ligneIndex, 0, NOMBRE_COLONNES)}
                    required
                  />
                </td>
                <td>
                  <input
                    data-ligne={ligneIndex}
                    data-colonne={1}
                    type="number"
                    value={ligne.pourcentage}
                    onChange={(e) => majLigne(ligneIndex, "pourcentage", e.target.value)}
                    onKeyDown={(e) => surTouche(e, ligneIndex, 1, NOMBRE_COLONNES)}
                  />
                </td>
                <td>
                  <input
                    data-ligne={ligneIndex}
                    data-colonne={2}
                    type="number"
                    step="0.01"
                    value={ligne.montant}
                    onChange={(e) => majLigne(ligneIndex, "montant", e.target.value)}
                    onKeyDown={(e) => surTouche(e, ligneIndex, 2, NOMBRE_COLONNES)}
                    required
                  />
                </td>
                <td>
                  <input
                    type="checkbox"
                    checked={ligne.genererFacture}
                    onChange={(e) => majLigne(ligneIndex, "genererFacture", e.target.checked)}
                  />
                </td>
                <td>
                  <button
                    type="button"
                    onClick={() => retirerLigne(ligneIndex)}
                    disabled={lignes.length <= 2}
                  >
                    Retirer
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <button type="button" onClick={ajouterLigne}>
          Ajouter un payeur
        </button>
        <p>
          Total saisi : {Math.round(sommeMontants)} € / Montant de
          l&apos;échéance : {Math.round(montantEcheance)} €
        </p>
        {erreur && <p role="alert">{erreur}</p>}
        {succes && <p role="status">{succes}</p>}
        <button type="submit" disabled={enCours}>
          Enregistrer la répartition
        </button>
      </form>
    </section>
  );
}
