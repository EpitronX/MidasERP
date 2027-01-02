"use client";

import { useState } from "react";
import { normaliserCodePromo, resoudreRemise } from "@/lib/codes-promo";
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
  const [codePromo, setCodePromo] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const tarifSelectionne = aDesTarifs ? tarifs.find((t) => t.id === tarifId) : undefined;
  const quotaEpuise = Boolean(
    tarifSelectionne && tarifSelectionne.quotaRestant !== null && tarifSelectionne.quotaRestant <= 0,
  );
  const desactive = !paiementConfigure || enCours || (aDesTarifs && (!tarifId || quotaEpuise));

  const codePromoNormalise = normaliserCodePromo(codePromo);

  // Calcul du total de base cote client (logique pure partagee avec le serveur).
  // La remise promo reelle est validee cote serveur ; ici on affiche le total
  // avant remise et on signale qu'un code sera verifie au paiement.
  const quantiteEffective = Number.isFinite(quantite) ? Math.max(1, Math.min(10, Math.trunc(quantite))) : 1;
  let totalBaseCentimes: number | null = null;
  if (aDesTarifs && tarifSelectionne) {
    const r = resoudreRemise({
      code: null,
      codePromo: null,
      evenementIdCommande: evenementId,
      prixUnitaireCentimes: tarifSelectionne.prixCentimes,
      quantite: quantiteEffective,
    });
    if (r.ok) totalBaseCentimes = r.prixFinalTotalCentimes;
  } else if (!aDesTarifs) {
    const montant = Number(prix);
    if (Number.isFinite(montant) && montant > 0) {
      const centimes = Math.round(montant * 100);
      if (centimes >= 1) {
        const r = resoudreRemise({
          code: null,
          codePromo: null,
          evenementIdCommande: evenementId,
          prixUnitaireCentimes: centimes,
          quantite: 1,
        });
        if (r.ok) totalBaseCentimes = r.prixFinalTotalCentimes;
      }
    }
  }

  async function acheter() {
    // A-02 : zero fetch si le paiement n'est pas configure.
    if (!paiementConfigure || enCours) return;
    setErreur(null);

    let body: Record<string, unknown>;
    if (aDesTarifs) {
      if (!tarifId) {
        setErreur("Veuillez selectionner un tarif.");
        return;
      }
      if (quotaEpuise) {
        setErreur("Ce tarif est epuise.");
        return;
      }
      const q = Number.isFinite(quantite) ? Math.trunc(quantite) : 1;
      if (q < 1 || q > 10) {
        setErreur("La quantite doit etre comprise entre 1 et 10.");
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

    if (codePromoNormalise) {
      body.codePromo = codePromoNormalise;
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
        setErreur(donnees?.error ?? "Impossible de creer la session de paiement.");
        setEnCours(false);
        return;
      }

      if (typeof donnees?.url === "string" && donnees.url.length > 0) {
        window.location.href = donnees.url;
        return;
      }

      setErreur("Reponse de paiement invalide.");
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
                          ? "Epuise"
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
          Prix (EUR)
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
          Quantite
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

      <label className={styles.label}>
        Code promo (optionnel)
        <input
          className={styles.input}
          type="text"
          value={codePromo}
          onChange={(e) => setCodePromo(e.target.value)}
          disabled={!paiementConfigure || enCours}
          autoComplete="off"
          spellCheck={false}
          maxLength={64}
          placeholder="Ex. NOEL20"
        />
      </label>

      {totalBaseCentimes !== null && (
        <p className={styles.total} aria-live="polite">
          Total {codePromoNormalise ? "avant remise" : ""} : <strong>{formaterPrix(totalBaseCentimes)}</strong>
          {codePromoNormalise && (
            <span className={styles.totalRemise}> — remise "{codePromoNormalise}" verifiee au paiement</span>
          )}
        </p>
      )}

      <div className={styles.actions}>
        <button
          className={styles.button}
          type="button"
          onClick={acheter}
          disabled={desactive}
          aria-disabled={desactive}
        >
          {enCours ? "Redirection vers le paiement..." : "Acheter"}
        </button>
      </div>
      {!paiementConfigure && (
        <p className={styles.status} role="status">Paiement en ligne non configure</p>
      )}
      {erreur && <p className={styles.error} role="alert">{erreur}</p>}
    </div>
  );
}
