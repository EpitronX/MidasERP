"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { mouvements } from "@/db/schema-metier";
import BoutonSuppression from "@/components/bouton-suppression";

type Mouvement = InferSelectModel<typeof mouvements>;

export default function MouvementForm({
  mouvement,
  peutSupprimer = true,
}: {
  mouvement?: Mouvement;
  /** Droit `mouvements/suppression` évalué côté serveur (page [id]) ;
   *  défaut `true` pour `mouvements/nouveau` et tout appelant sans droit. */
  peutSupprimer?: boolean;
}) {
  const router = useRouter();
  const [date, setDate] = useState(mouvement?.date ?? "");
  const [poste, setPoste] = useState(mouvement?.poste ?? "");
  const [sens, setSens] = useState(mouvement?.sens ?? "");
  const [montant, setMontant] = useState(mouvement?.montant ?? "");
  const [justificatif, setJustificatif] = useState(
    mouvement?.justificatif ?? "",
  );
  const [rapproche, setRapproche] = useState(mouvement?.rapproche ?? false);
  const [compteNum, setCompteNum] = useState(mouvement?.compteNum ?? "");
  const [compteLib, setCompteLib] = useState(mouvement?.compteLib ?? "");
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const url = mouvement
      ? `/api/mouvements/${mouvement.id}`
      : "/api/mouvements";
    const methode = mouvement ? "PATCH" : "POST";

    const response = await fetch(url, {
      method: methode,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        date,
        poste,
        sens,
        montant: montant ? Number(montant) : undefined,
        justificatif: justificatif || null,
        rapproche,
        compteNum: compteNum || null,
        compteLib: compteLib || null,
        // Le PATCH exige le verrouillage optimiste (champVersion) : renvoyer
        // la version lue à l'ouverture du formulaire, sinon la route répond
        // 400. Le POST n'attend pas ce champ, on ne l'envoie donc qu'en
        // édition (spread conditionnel identique aux autres formulaires).
        ...(mouvement ? { version: mouvement.version } : {}),
      }),
    });

    if (!response.ok) {
      setErreur("Impossible d'enregistrer le mouvement.");
      return;
    }

    router.push("/mouvements");
    router.refresh();
  }

  return (
    <form onSubmit={soumettre}>
      <label>
        Date
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          required
        />
      </label>
      <label>
        Poste
        <input value={poste} onChange={(e) => setPoste(e.target.value)} required />
      </label>
      <label>
        Sens
        <input value={sens} onChange={(e) => setSens(e.target.value)} required />
      </label>
      <label>
        Montant (€)
        <input
          type="number"
          step="0.01"
          value={montant}
          onChange={(e) => setMontant(e.target.value)}
          required
        />
      </label>
      <label>
        Justificatif
        <input
          value={justificatif ?? ""}
          onChange={(e) => setJustificatif(e.target.value)}
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={rapproche}
          onChange={(e) => setRapproche(e.target.checked)}
        />
        Rapproché
      </label>
      <label>
        Numéro de compte (export FEC)
        <input
          value={compteNum ?? ""}
          onChange={(e) => setCompteNum(e.target.value)}
          placeholder="ex. 606100"
        />
      </label>
      <label>
        Libellé du compte
        <input
          value={compteLib ?? ""}
          onChange={(e) => setCompteLib(e.target.value)}
          placeholder="ex. Achats"
        />
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Enregistrer</button>
      {mouvement && (
        <BoutonSuppression
          url={`/api/mouvements/${mouvement.id}`}
          redirectionApres="/mouvements"
          afficher={peutSupprimer}
        />
      )}
    </form>
  );
}
