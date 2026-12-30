"use client";

import { useEffect, useRef, useState } from "react";
import {
  accorderConsentementSuivi,
  consentementSuiviAccorde,
  retirerConsentementSuivi,
} from "@/lib/openreplay";

// Bannière de consentement au suivi UX OpenReplay (P1 RGPD, fix ff75eb0).
//
// Le tracker ne démarre SANS consentement (repli voulu, cf.
// src/lib/openreplay.ts). Ce composant recueille le premier choix de
// l'utilisateur :
//   - « Accepter » → accorderConsentementSuivi() (démarre le suivi et rejoue
//     le souhait déjà exprimé par les pages) ;
//   - « Refuser »  → retirerConsentementSuivi() (efface l'accord + discard(),
//     retrait définitif jusqu'au rechargement suivant).
//
// Réversibilité (art. 21 RGPD, promesse de /confidentialite) : un choix déjà
// tranché n'est jamais figé. Quand l'état est « accorde » ou « refuse », la
// bannière se MASQUE mais un lien discret « Gérer le suivi d'expérience » la
// rouvre en mode gestion (titre/texte adaptés, bouton « Retirer mon accord »
// ou « Accepter », plus fermeture).
//
// SSR-safe : rien n'est lu au rendu serveur. L'état démarre à `masque`
// (placeholder neutre : aucun contenu flashé) ; seul un `useEffect` (montage
// client) lit localStorage via consentementSuiviAccorde() et décide
// d'afficher la bannière.
//
// Mémoire du refus : retirerConsentementSuivi() EFFACE la clé de
// consentement, donc l'absence de clé ne distingue pas « jamais demandé » de
// « refusé ». On mémorise donc le refus sous une clé locale dédiée pour ne
// pas re-demander à chaque chargement. Cette clé n'est lue ni écrite que par
// ce composant ; le module openreplay n'est jamais contourné (on n'écrit
// jamais CLE_CONSENTEMENT_SUIVI directement).
const CLE_REFUS_SUIVI = "midas:suivi-ux-consentement-refus";

// État du consentement, déduit des deux sources (accord de la lib + refus
// local). Fonction pure : testable sans React ni navigateur (C1-a).
export function etatConsentementSuivi(lecture: {
  consentementAccorde: boolean;
  refus: string | null;
}): "accorde" | "refuse" | "inconnu" {
  if (lecture.consentementAccorde) return "accorde";
  if (lecture.refus !== null && lecture.refus !== "") return "refuse";
  return "inconnu";
}

// Décision d'affichage initial : la bannière ne se montre qu'à l'état
// « inconnu » — un choix déjà tranché passe par le lien « Gérer… » (C1-b).
// Fonction pure, exportée pour les tests unitaires.
export function affichageInitial(
  etat: "accorde" | "refuse" | "inconnu",
): "banniere" | "masque" {
  return etat === "inconnu" ? "banniere" : "masque";
}

// Panneau affiché : « masque » (rien), « banniere » (demande initiale) ou
// « gérer » (réversibilité, choix déjà tranché).
type EtatAffichage = "masque" | "banniere" | "gerer";

export default function BanniereConsentementSuivi() {
  const [etat, setEtat] = useState<"accorde" | "refuse" | "inconnu">("inconnu");
  const [etatAffiche, setEtatAffiche] = useState<EtatAffichage>("masque");
  const regionRef = useRef<HTMLDivElement>(null);

  // Une bannière ouverte : la demande initiale ou le mode gestion.
  const banniereOuverte = etatAffiche === "banniere" || etatAffiche === "gerer";
  // Lien discret de réversibilité : seulement si un choix est déjà tranché
  // et que le panneau de gestion est fermé.
  const lienGererVisible = etat !== "inconnu" && !banniereOuverte;

  // Décision d'affichage uniquement après montage : aucun localStorage côté
  // serveur, aucun flash d'une bannière déjà tranchée.
  useEffect(() => {
    try {
      const etatInitial = etatConsentementSuivi({
        consentementAccorde: consentementSuiviAccorde(),
        refus: window.localStorage?.getItem(CLE_REFUS_SUIVI) ?? null,
      });
      setEtat(etatInitial);
      setEtatAffiche(affichageInitial(etatInitial));
    } catch {
      // Stockage indisponible : pas de bannière, pas d'erreur.
    }
  }, []);

  // Focus géré : à l'apparition, le focus entre dans la région pour que les
  // utilisateur·ices au clavier atteignent immédiatement les actions.
  useEffect(() => {
    if (banniereOuverte) regionRef.current?.focus();
  }, [banniereOuverte]);

  // Échap = fermer la bannière affichée : sur la demande initiale, fermer
  // reste un refus (défaut sûr, droit d'opposition — comportement conservé) ;
  // en mode gestion, simple fermeture sans aucun changement de consentement.
  useEffect(() => {
    if (etatAffiche === "masque") return;
    function surTouche(evenement: KeyboardEvent) {
      if (evenement.key !== "Escape") return;
      if (etatAffiche === "gerer") fermerGestion();
      else refuser();
    }
    window.addEventListener("keydown", surTouche);
    return () => window.removeEventListener("keydown", surTouche);
  }, [etatAffiche]);

  function accepter() {
    try {
      accorderConsentementSuivi();
      // M1 : le nouvel accord efface la mémoire du refus — les deux choix
      // s'excluent (même try/catch que l'accord).
      window.localStorage?.removeItem(CLE_REFUS_SUIVI);
    } catch {
      // Stockage indisponible : l'accord reste valable pour cette session.
    }
    setEtat("accorde");
    setEtatAffiche("masque");
  }

  function refuser() {
    retirerConsentementSuivi();
    try {
      window.localStorage?.setItem(CLE_REFUS_SUIVI, "1");
    } catch {
      // Stockage indisponible : le refus reste valable pour cette session.
    }
    setEtat("refuse");
    setEtatAffiche("masque");
  }

  // C1-d : « Retirer mon accord » → retour à l'état neutre. On retire
  // l'accord (lib) ET on SUPPRIME la mémoire du refus, puis on re-masque :
  // l'état redevient « inconnu », donc la bannière initiale réapparaîtra au
  // prochain montage. C'est voulu — la réversibilité (art. 21 RGPD) laisse
  // le choix entièrement ouvert, on ne re-force rien d'office ici.
  function retirerAccord() {
    retirerConsentementSuivi();
    try {
      window.localStorage?.removeItem(CLE_REFUS_SUIVI);
    } catch {
      // Stockage indisponible : rien à effacer de toute façon.
    }
    setEtat("inconnu");
    setEtatAffiche("masque");
  }

  // Fermeture du panneau de gestion : ne touche jamais au consentement.
  function fermerGestion() {
    setEtatAffiche("masque");
  }

  // Placeholder neutre avant décision (et après choix) : rien de flashé.
  if (!banniereOuverte) {
    // Lien discret de réversibilité (art. 21 RGPD) : toujours accessible
    // quand un choix est déjà tranché.
    if (!lienGererVisible) return null;
    return (
      <button
        type="button"
        onClick={() => setEtatAffiche("gerer")}
        style={{
          position: "fixed",
          bottom: "0.35rem",
          right: "0.75rem",
          zIndex: 50,
          background: "transparent",
          color: "#9ca3af",
          border: "none",
          padding: "0.25rem 0.5rem",
          fontSize: "0.75rem",
          textDecoration: "underline",
          cursor: "pointer",
        }}
      >
        Gérer le suivi d&apos;expérience
      </button>
    );
  }

  const modeGestion = etatAffiche === "gerer";

  return (
    <div
      ref={regionRef}
      role="region"
      aria-label={
        modeGestion
          ? "Gestion du consentement au suivi d'expérience"
          : "Consentement au suivi d'expérience utilisateur"
      }
      tabIndex={-1}
      style={{
        position: "fixed",
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: 50,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: "1rem",
        padding: "1rem 1.5rem",
        background: "var(--couleur-structure)",
        color: "#e5e7eb",
        boxShadow: "0 -2px 8px rgba(0, 0, 0, 0.25)",
        outline: "none",
      }}
    >
      {modeGestion ? (
        <>
          <p style={{ margin: 0, maxWidth: "48rem", fontSize: "0.95rem" }}>
            {etat === "accorde" ? (
              <>
                <strong>Suivi d&apos;expérience : accord actif.</strong>{" "}
                MIDAS ERP mesure l&apos;usage (OpenReplay, auto-hébergé)
                uniquement avec votre accord. Vous pouvez le retirer à tout
                moment, sans impact sur les fonctionnalités.
              </>
            ) : (
              <>
                <strong>Suivi d&apos;expérience : refus enregistré.</strong>{" "}
                Le suivi d&apos;expérience reste désactivé : rien ne démarre
                sans votre accord. Vous pouvez changer d&apos;avis à tout
                moment, sans impact sur les fonctionnalités.
              </>
            )}
          </p>
          <div style={{ display: "flex", gap: "0.5rem", flexShrink: 0 }}>
            {etat === "accorde" ? (
              <button
                type="button"
                onClick={retirerAccord}
                style={{
                  background: "transparent",
                  color: "#e5e7eb",
                  border: "1px solid #e5e7eb",
                }}
              >
                Retirer mon accord
              </button>
            ) : (
              <button
                type="button"
                onClick={accepter}
                style={{
                  background: "var(--couleur-accent)",
                  color: "var(--couleur-accent-texte)",
                  border: "none",
                }}
              >
                Accepter
              </button>
            )}
            <button
              type="button"
              onClick={fermerGestion}
              style={{
                background: "transparent",
                color: "#e5e7eb",
                border: "1px solid #e5e7eb",
              }}
            >
              Fermer
            </button>
          </div>
        </>
      ) : (
        <>
          <p style={{ margin: 0, maxWidth: "48rem", fontSize: "0.95rem" }}>
            MIDAS ERP utilise un suivi d&apos;expérience utilisateur (OpenReplay,
            auto-hébergé) pour détecter les difficultés d&apos;usage. Aucune
            donnée personnelle n&apos;est enregistrée et rien ne démarre sans
            votre accord. Vous pouvez refuser sans impact sur les
            fonctionnalités.
          </p>
          <div style={{ display: "flex", gap: "0.5rem", flexShrink: 0 }}>
            <button
              type="button"
              onClick={accepter}
              style={{
                background: "var(--couleur-accent)",
                color: "var(--couleur-accent-texte)",
                border: "none",
              }}
            >
              Accepter
            </button>
            <button
              type="button"
              onClick={refuser}
              style={{
                background: "transparent",
                color: "#e5e7eb",
                border: "1px solid #e5e7eb",
              }}
            >
              Refuser
            </button>
          </div>
        </>
      )}
    </div>
  );
}
