"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { paiements, evenements, artistes } from "@/db/schema-metier";
import BoutonSuppression from "@/components/bouton-suppression";
import { suivreEvenementMetier } from "@/lib/openreplay";

type Paiement = InferSelectModel<typeof paiements>;
type Evenement = Pick<InferSelectModel<typeof evenements>, "id" | "nom">;
type Artiste = Pick<InferSelectModel<typeof artistes>, "id" | "nom">;

export default function PaiementForm({
  paiement,
  evenementsDisponibles,
  artistesDisponibles,
  peutSupprimer = true,
}: {
  paiement?: Paiement;
  evenementsDisponibles: Evenement[];
  artistesDisponibles: Artiste[];
  /** Droit `paiements/suppression` évalué côté serveur (page [id]) ;
   *  défaut `true` pour `paiements/nouveau` et tout appelant sans droit. */
  peutSupprimer?: boolean;
}) {
  const router = useRouter();
  const [evenementId, setEvenementId] = useState(paiement?.evenementId ?? "");
  const [artisteId, setArtisteId] = useState(paiement?.artisteId ?? "");
  const [role, setRole] = useState(paiement?.role ?? "");
  const [montantSaisi, setMontantSaisi] = useState(
    paiement?.montantSaisi ?? "",
  );
  const [referenceFacture, setReferenceFacture] = useState(
    paiement?.referenceFacture ?? "",
  );
  const [factureRecue, setFactureRecue] = useState(
    paiement?.factureRecue ?? false,
  );
  const [dateVersement, setDateVersement] = useState(
    paiement?.dateVersement ?? "",
  );
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const url = paiement ? `/api/paiements/${paiement.id}` : "/api/paiements";
    const methode = paiement ? "PATCH" : "POST";

    const response = await fetch(url, {
      method: methode,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        evenementId: evenementId || null,
        artisteId: artisteId || null,
        role: role || null,
        montantSaisi: montantSaisi ? Number(montantSaisi) : null,
        referenceFacture: referenceFacture || null,
        factureRecue,
        dateVersement: dateVersement || null,
        // Le PATCH exige `champVersion` (verrouillage optimiste) : on renvoie
        // la version lue à l'ouverture du formulaire. Absent du POST (création).
        ...(paiement ? { version: paiement.version } : {}),
      }),
    });

    if (!response.ok) {
      const corps = await response.json().catch(() => ({} as { error?: string }));
      setErreur(corps?.error ?? "Impossible d'enregistrer le paiement." as string | null);
      return;
    }

    suivreEvenementMetier("paiement_enregistre", {
      estNouveau: !paiement,
      factureRecue,
    });
    router.push("/paiements");
    router.refresh();
  }

  return (
    <form onSubmit={soumettre}>
      <label>
        Événement
        <select
          value={evenementId}
          onChange={(e) => setEvenementId(e.target.value)}
        >
          <option value="">Aucun</option>
          {evenementsDisponibles.map((evenement) => (
            <option key={evenement.id} value={evenement.id}>
              {evenement.nom}
            </option>
          ))}
        </select>
      </label>
      <label>
        Artiste
        <select value={artisteId} onChange={(e) => setArtisteId(e.target.value)}>
          <option value="">Aucun</option>
          {artistesDisponibles.map((artiste) => (
            <option key={artiste.id} value={artiste.id}>
              {artiste.nom}
            </option>
          ))}
        </select>
      </label>
      <label>
        Rôle
        <input value={role ?? ""} onChange={(e) => setRole(e.target.value)} />
      </label>
      <label>
        Montant saisi (€)
        <input
          type="number"
          step="0.01"
          value={montantSaisi ?? ""}
          onChange={(e) => setMontantSaisi(e.target.value)}
          required
        />
      </label>
      <label>
        Référence facture
        <input
          value={referenceFacture ?? ""}
          onChange={(e) => setReferenceFacture(e.target.value)}
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={factureRecue}
          onChange={(e) => setFactureRecue(e.target.checked)}
        />
        Facture reçue
      </label>
      <label>
        Date de versement
        <input
          type="date"
          value={dateVersement ?? ""}
          onChange={(e) => setDateVersement(e.target.value)}
        />
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Enregistrer</button>
      {paiement && (
        <BoutonSuppression
          url={`/api/paiements/${paiement.id}`}
          redirectionApres="/paiements"
          afficher={peutSupprimer}
        />
      )}
    </form>
  );
}
