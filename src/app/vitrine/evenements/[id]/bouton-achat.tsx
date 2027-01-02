"use client";

import { useState } from "react";
import styles from "./bouton-achat.module.css";

type Props = {
  evenementId: string;
  paiementConfigure: boolean;
  libelle: string;
};

export default function BoutonAchat({ evenementId, paiementConfigure, libelle }: Props) {
  const [prix, setPrix] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const desactive = !paiementConfigure || enCours;

  async function acheter() {
    if (!paiementConfigure || enCours) return;
    setErreur(null);

    const montant = Number(prix);
    if (!Number.isFinite(montant) || montant <= 0) {
      setErreur("Veuillez saisir un prix valide (montant positif).");
      return;
    }

    setEnCours(true);
    try {
      const reponse = await fetch(`/api/public/billetterie/${evenementId}/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prix: montant, source: "vitrine" }),
      });

      const donnees = (await reponse.json().catch(() => null)) as
        | { url?: string; error?: string }
        | null;

      if (!reponse.ok) {
        setErreur(donnees?.error ?? "Impossible de créer la session de paiement.");
        setEnCours(false);
        return;
      }

      if (typeof donnees?.url === "string" && donnees.url.length > 0) {
        window.location.href = donnees.url;
        return;
      }

      setErreur("Réponse de paiement invalide.");
      setEnCours(false);
    } catch {
      setErreur("Impossible de contacter le serveur de paiement.");
      setEnCours(false);
    }
  }

  return (
    <div className={styles.wrap}>
      <p className={styles.libelle}>{libelle}</p>
      <label className={styles.label}>
        Prix (€)
        <input
          className={styles.input}
          type="number"
          min="0.01"
          step="0.01"
          inputMode="decimal"
          value={prix}
          onChange={(e) => setPrix(e.target.value)}
          disabled={desactive}
        />
      </label>
      <div className={styles.actions}>
        <button
          className={styles.button}
          type="button"
          onClick={acheter}
          disabled={desactive}
          aria-disabled={desactive}
        >
          {enCours ? "Redirection vers le paiement…" : "Acheter"}
        </button>
      </div>
      {!paiementConfigure && (
        <p className={styles.status} role="status">Paiement en ligne non configuré</p>
      )}
      {erreur && <p className={styles.error} role="alert">{erreur}</p>}
    </div>
  );
}
