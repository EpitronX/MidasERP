"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import type { ResultatPremierPas } from "@/lib/premier-pas";
import styles from "./premier-pas.module.css";

const CLE_SOBRE = "midaserp-premier-pas-sobre";

type Props = {
  resultat: ResultatPremierPas;
};

function lirePreferenceSobre(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(CLE_SOBRE) === "1";
  } catch {
    return false;
  }
}

function ecrirePreferenceSobre(valeur: boolean): void {
  try {
    if (valeur) {
      window.localStorage.setItem(CLE_SOBRE, "1");
    } else {
      window.localStorage.removeItem(CLE_SOBRE);
    }
  } catch {
    // Stockage indisponible (navigation privée restrictive) : mode sobre non persisté.
  }
}

export function PremierPas({ resultat }: Props) {
  const { etapes, progression, termine } = resultat;
  const [modeSobre, setModeSobre] = useState(false);
  const [deplieTermine, setDeplieTermine] = useState(false);
  const [pret, setPret] = useState(false);
  const idListe = useId();

  useEffect(() => {
    setModeSobre(lirePreferenceSobre());
    setPret(true);
  }, []);

  // Une fois terminé, le guide se replie par défaut (ligne discrète).
  // L'utilisateur peut le déplier/replier manuellement.
  useEffect(() => {
    if (!termine) {
      setDeplieTermine(false);
    }
  }, [termine]);

  const basculerModeSobre = () => {
    setModeSobre((actuel) => {
      const suivant = !actuel;
      ecrirePreferenceSobre(suivant);
      return suivant;
    });
  };

  const nbCompletes = etapes.filter((e) => e.complete).length;

  if (modeSobre && !termine) {
    return (
      <div className={styles.sobreCompact}>
        <p className={styles.sobreTexte}>
          Guide « Premier pas » masqué.
        </p>
        <button
          type="button"
          className={`btn-ghost ${styles.boutonLien}`}
          onClick={basculerModeSobre}
          aria-pressed={modeSobre}
        >
          Afficher le guide
        </button>
      </div>
    );
  }

  if (termine && !deplieTermine) {
    return (
      <div className={styles.termineCompact} aria-live="polite">
        <p className={styles.termineTexte}>
          <span className={styles.termineCoche} aria-hidden="true">✓</span>
          Parcours « Premier pas » terminé
        </p>
        <button
          type="button"
          className={`btn-ghost ${styles.boutonLien}`}
          onClick={() => setDeplieTermine(true)}
          aria-expanded={false}
        >
          Afficher le détail
        </button>
      </div>
    );
  }

  return (
    <section className={styles.carte} aria-labelledby={`${idListe}-titre`}>
      <div className={styles.entete}>
        <div className={styles.enteteTexte}>
          <p className={styles.surtitre}>Parcours d&apos;activation</p>
          <h2 id={`${idListe}-titre`} className={styles.titre}>
            Premier pas
          </h2>
          <p className={styles.sousTitre}>
            {termine
              ? "Votre espace est prêt. Vous pouvez revoir les étapes ci-dessous."
              : "Quelques actions pour démarrer sereinement."}
          </p>
        </div>
        <div className={styles.enteteActions}>
          {termine ? (
            <button
              type="button"
              className={`btn-ghost ${styles.boutonLien}`}
              onClick={() => setDeplieTermine(false)}
              aria-expanded={true}
              aria-controls={idListe}
            >
              Replier
            </button>
          ) : (
            <button
              type="button"
              className={`btn-ghost ${styles.boutonLien}`}
              onClick={basculerModeSobre}
              aria-pressed={modeSobre}
              title="Masquer ce guide (vous pourrez le réafficher)"
            >
              Masquer ce guide
            </button>
          )}
        </div>
      </div>

      <div className={styles.progressionBloc}>
        <div className={styles.progressionMeta}>
          <span className={styles.progressionLabel}>Progression</span>
          <span className={styles.progressionValeur}>
            {nbCompletes}/{etapes.length} · {progression} %
          </span>
        </div>
        <div
          className={styles.barre}
          role="progressbar"
          aria-label="Progression du parcours Premier pas"
          aria-valuenow={progression}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className={styles.barreRemplissage}
            style={{ transform: `scaleX(${progression / 100})` }}
          />
        </div>
      </div>

      <ol id={idListe} className={styles.liste}>
        {etapes.map((etape) => (
          <li
            key={etape.id}
            className={`${styles.etape} ${etape.complete ? styles.etapeComplete : ""}`}
          >
            <span
              className={`${styles.indicateur} ${etape.complete ? styles.indicateurComplete : ""}`}
              aria-hidden="true"
            >
              {etape.complete ? "✓" : "○"}
            </span>
            <div className={styles.etapeCorps}>
              <div className={styles.etapeTitreLigne}>
                <Link className={styles.etapeLien} href={etape.href}>
                  {etape.titre}
                </Link>
                <span className={styles.etapeStatut}>
                  {etape.complete ? "Terminé" : etape.conditionnelle ? "À découvrir" : "À faire"}
                </span>
              </div>
              <p className={styles.etapeDescription}>{etape.description}</p>
            </div>
          </li>
        ))}
      </ol>
      {!pret ? <span className={styles.srOnly}>Chargement des préférences d’affichage.</span> : null}
    </section>
  );
}

export default PremierPas;
