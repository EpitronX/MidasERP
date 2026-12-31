"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { echeances } from "@/db/schema-metier";
import BoutonSuppression from "@/components/bouton-suppression";

type Echeance = InferSelectModel<typeof echeances>;

export default function EcheanceForm({
  echeance,
  peutSupprimer = true,
}: {
  echeance?: Echeance;
  /** Droit `echeances/suppression` évalué côté serveur (page [id]) ;
   *  défaut `true` pour `echeances/nouveau` et tout appelant sans droit. */
  peutSupprimer?: boolean;
}) {
  const router = useRouter();
  const [libelle, setLibelle] = useState(echeance?.libelle ?? "");
  const [dateEcheance, setDateEcheance] = useState(
    echeance?.dateEcheance ?? "",
  );
  const [montant, setMontant] = useState(echeance?.montant ?? "");
  const [alerte, setAlerte] = useState(echeance?.alerte ?? false);
  const [sens, setSens] = useState(echeance?.sens ?? "sortie");
  const [recurrence, setRecurrence] = useState(echeance?.recurrence ?? "");
  const [actif, setActif] = useState(echeance?.actif ?? true);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const url = echeance ? `/api/echeances/${echeance.id}` : "/api/echeances";
    const methode = echeance ? "PATCH" : "POST";

    const response = await fetch(url, {
      method: methode,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        libelle,
        dateEcheance,
        montant: montant ? Number(montant) : null,
        alerte,
        sens,
        recurrence: recurrence || null,
        actif,
        // PATCH : champVersion (validation.ts) exige le numéro de version lu,
        // sinon la route répond 400 à chaque édition — le POST n'a pas besoin
        // de ce champ, d'où le spread conditionnel sur `echeance`.
        ...(echeance ? { version: echeance.version } : {}),
      }),
    });

    if (!response.ok) {
      setErreur("Impossible d'enregistrer l'échéance.");
      return;
    }

    router.push("/echeances");
    router.refresh();
  }

  return (
    <form onSubmit={soumettre}>
      <label>
        Libellé
        <input
          value={libelle}
          onChange={(e) => setLibelle(e.target.value)}
          required
        />
      </label>
      <label>
        Date d&apos;échéance
        <input
          type="date"
          value={dateEcheance}
          onChange={(e) => setDateEcheance(e.target.value)}
          required
        />
      </label>
      <label>
        Montant (€)
        <input
          type="number"
          step="0.01"
          value={montant ?? ""}
          onChange={(e) => setMontant(e.target.value)}
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={alerte}
          onChange={(e) => setAlerte(e.target.checked)}
        />
        Alerte
      </label>
      <label>
        Sens (prévisionnel de trésorerie)
        <select value={sens} onChange={(e) => setSens(e.target.value)}>
          <option value="sortie">Sortie (charge à régler)</option>
          <option value="entree">Entrée (facture émise)</option>
        </select>
      </label>
      <label>
        Récurrence (charge récurrente, optionnel)
        <select value={recurrence ?? ""} onChange={(e) => setRecurrence(e.target.value)}>
          <option value="">Aucune (échéance ponctuelle)</option>
          <option value="mensuelle">Mensuelle</option>
          <option value="trimestrielle">Trimestrielle</option>
          <option value="annuelle">Annuelle</option>
        </select>
      </label>
      {recurrence && (
        <label>
          <input
            type="checkbox"
            checked={actif}
            onChange={(e) => setActif(e.target.checked)}
          />
          Charge récurrente active
        </label>
      )}
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Enregistrer</button>
      {echeance && (
        <BoutonSuppression
          url={`/api/echeances/${echeance.id}`}
          redirectionApres="/echeances"
          afficher={peutSupprimer}
        />
      )}
    </form>
  );
}
