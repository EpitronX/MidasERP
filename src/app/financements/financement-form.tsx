"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { financements } from "@/db/schema-metier";
import BoutonSuppression from "@/components/bouton-suppression";

type Financement = InferSelectModel<typeof financements>;

export default function FinancementForm({
  financement,
  peutSupprimer = true,
}: {
  financement?: Financement;
  /** Droit `financements/suppression` évalué côté serveur (page [id]) ;
   *  défaut `true` pour `financements/nouveau` et tout appelant sans droit. */
  peutSupprimer?: boolean;
}) {
  const router = useRouter();
  const [organisme, setOrganisme] = useState(financement?.organisme ?? "");
  const [montantDemande, setMontantDemande] = useState(
    financement?.montantDemande ?? "",
  );
  const [montantObtenu, setMontantObtenu] = useState(
    financement?.montantObtenu ?? "",
  );
  const [statut, setStatut] = useState(financement?.statut ?? "demande");
  const [alerte, setAlerte] = useState(financement?.alerte ?? false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const url = financement
      ? `/api/financements/${financement.id}`
      : "/api/financements";
    const methode = financement ? "PATCH" : "POST";

    const response = await fetch(url, {
      method: methode,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        organisme,
        montantDemande: montantDemande ? Number(montantDemande) : null,
        montantObtenu: montantObtenu ? Number(montantObtenu) : null,
        statut,
        alerte,
        // PATCH : champVersion (validation.ts) exige le numéro de version lu,
        // pour le verrouillage optimiste — absent → 400 systématique (POST inchangé).
        ...(financement ? { version: financement.version } : {}),
      }),
    });

    if (!response.ok) {
      setErreur("Impossible d'enregistrer le financement.");
      return;
    }

    router.push("/financements");
    router.refresh();
  }

  return (
    <form onSubmit={soumettre}>
      <label>
        Organisme
        <input
          value={organisme}
          onChange={(e) => setOrganisme(e.target.value)}
          required
        />
      </label>
      <label>
        Montant demandé (€)
        <input
          type="number"
          step="0.01"
          value={montantDemande ?? ""}
          onChange={(e) => setMontantDemande(e.target.value)}
        />
      </label>
      <label>
        Montant obtenu (€)
        <input
          type="number"
          step="0.01"
          value={montantObtenu ?? ""}
          onChange={(e) => setMontantObtenu(e.target.value)}
        />
      </label>
      <label>
        Statut
        <input value={statut} onChange={(e) => setStatut(e.target.value)} />
      </label>
      <label>
        <input
          type="checkbox"
          checked={alerte}
          onChange={(e) => setAlerte(e.target.checked)}
        />
        Alerte
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Enregistrer</button>
      {financement && (
        <BoutonSuppression
          url={`/api/financements/${financement.id}`}
          redirectionApres="/financements"
          afficher={peutSupprimer}
        />
      )}
    </form>
  );
}
