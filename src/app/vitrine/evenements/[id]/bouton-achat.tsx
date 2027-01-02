"use client";

import { useState } from "react";
import styles from "./bouton-achat.module.css";

export type TarifPublic = {
  id: string;
  libelle: string;
  prixCentimes: number;
  quotaRestant: number | null;
};

type Props = {
  evenementId: string;
  paiementConfigure: boolean;
  libelle: string;
  tarifs?: TarifPublic[];
};

function formaterPrix(centimes: number): string {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(centimes / 100);
}

export default function BoutonAchat({ evenementId, paiementConfigure, libelle, tarifs = [] }: Props) {
  const aDesTarifs = tarifs.length > 0;
  const [prix, setPrix] = useState("");
  const [tarifId, setTarifId] = useState<string>("");
  const [quantite, setQuantite] = useState(1);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const tarifSelectionne = aDesTarifs ? tarifs.find((t) => t.id === tarifId) : undefined;
  const quotaEpuise = Boolean(
    tarifSelectionne && tarifSelectionne.quotaRestant !== null && tarifSelectionne.quotaRestant <= 0,
  );
  const desactive = !paiementConfigure || enCours || (aDesTarifs && (!tarifId || quotaEpuise));

  async function acheter() {
    // A-02 : zero fetch si le paiement n'est pas configure.
    if (!paiementConfigure || enCours) return;
    setErreur(null);

    let body: Record<string, unknown>;
    if (aDesTarifs) {
      if (!tarifId) {
        setErreur("Veuillez sélectionner un tarif.");
        return;
      }
      if (quotaEpuise) {
        setErreur("Ce tarif est épuisé.");
        return;
      }
      const q = Number.isFinite(quantite) ? Math.trunc(quantite) : 1;
      if (q < 1 || q > 10) {
        setErreur("La quantité doit être comprise entre 1 et 10.");
        return;
      }
      body = { tarifId, quantite: q, source: "vitrine" };
    } else {
      const montant = Number(prix);
      if (!Number.isFinite(montant) || montant <= 0) {
        setErreur("Veuillez saisir un prix valide (montant positif).");
        return;
      }
      body = { prix: montant, source: "vitrine" };
    }

    setEnCours(true);
    try {
      const reponse = await fetch(`/api/public/billetterie/${evenementId}/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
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

      {aDesTarifs ? (
        <fieldset className={styles.fieldset}>
          <legend className={styles.legend}>Choisissez un tarif</legend>
          <div className={styles.tarifs}>
            {tarifs.map((t) => {
              const epuise = t.quotaRestant !== null && t.quotaRestant <= 0;
              return (
                <label key={t.id} className={styles.tarifOption} data-epuise={epuise ? "true" : "false"}>
                  <input
                    className={styles.radio}
                    type="radio"
                    name="tarif"
                    value={t.id}
                    checked={tarifId === t.id}
                    onChange={() => setTarifId(t.id)}
                    disabled={!paiementConfigure || enCours || epuise}
                  />
                  <span className={styles.tarifTexte}>
                    <span className={styles.tarifLibelle}>{t.libelle}</span>
                    <span className={styles.tarifPrix}>{formaterPrix(t.prixCentimes)}</span>
                    {t.quotaRestant !== null && (
                      <span className={styles.tarifQuota}>
                        {epuise
                          ? "Épuisé"
                          : `${t.quotaRestant} place${t.quotaRestant > 1 ? "s" : ""} restante${t.quotaRestant > 1 ? "s" : ""}`}
                      </span>
                    )}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ) : (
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
      )}

      {aDesTarifs && (
        <label className={styles.label}>
          Quantité
          <input
            className={styles.input}
            type="number"
            min={1}
            max={10}
            step={1}
            inputMode="numeric"
            value={quantite}
            onChange={(e) => setQuantite(Number(e.target.value))}
            disabled={!paiementConfigure || enCours}
          />
        </label>
      )}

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
