"use client";

import { useEffect, useState } from "react";

// Bannière d'installation de la PWA, affichée au login (choix D3).
// - Android/Chrome/Edge : capte `beforeinstallprompt` et déclenche le
//   prompt natif du navigateur au clic.
// - iPhone/iPad (Safari) : aucun `beforeinstallprompt` n'existe, on affiche
//   à la place les étapes manuelles ("Partager" > "Sur l'écran d'accueil").
// Masquée si déjà installée (mode standalone) ou si l'utilisateur l'a
// fermée récemment (30 jours).

const CLE_MASQUAGE = "midas-pwa-banniere-masquee-jusqu-au";

type EvenementInstallation = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function estDejaInstallee(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function estIos(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

function masqueeRecemment(): boolean {
  const valeur = window.localStorage.getItem(CLE_MASQUAGE);
  if (!valeur) return false;
  return Date.now() < Number(valeur);
}

function masquerPour30Jours() {
  window.localStorage.setItem(
    CLE_MASQUAGE,
    String(Date.now() + 30 * 24 * 60 * 60 * 1000),
  );
}

export default function InstallateurPwa() {
  const [evenementInstallation, setEvenementInstallation] =
    useState<EvenementInstallation | null>(null);
  const [afficherInstructionsIos, setAfficherInstructionsIos] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    if (estDejaInstallee() || masqueeRecemment()) return;

    if (estIos()) {
      setAfficherInstructionsIos(true);
      setVisible(true);
      return;
    }

    function surPromptInstallation(evenement: Event) {
      evenement.preventDefault();
      setEvenementInstallation(evenement as EvenementInstallation);
      setVisible(true);
    }

    window.addEventListener("beforeinstallprompt", surPromptInstallation);
    return () =>
      window.removeEventListener("beforeinstallprompt", surPromptInstallation);
  }, []);

  if (!visible) return null;

  async function installer() {
    if (!evenementInstallation) return;
    await evenementInstallation.prompt();
    await evenementInstallation.userChoice;
    setVisible(false);
  }

  function fermer() {
    masquerPour30Jours();
    setVisible(false);
  }

  return (
    <div
      role="status"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "1rem",
        flexWrap: "wrap",
        padding: "0.75rem 1.5rem",
        background: "var(--couleur-structure-claire)",
        color: "#fff",
      }}
    >
      {afficherInstructionsIos ? (
        <p style={{ margin: 0 }}>
          Installez MIDAS ERP sur votre iPhone : appuyez sur{" "}
          <strong>Partager</strong>, puis <strong>Sur l&apos;écran d&apos;accueil</strong>.
        </p>
      ) : (
        <p style={{ margin: 0 }}>
          Installez MIDAS ERP sur cet appareil pour y accéder d&apos;un seul geste.
        </p>
      )}
      <div style={{ display: "flex", gap: "0.5rem" }}>
        {!afficherInstructionsIos && (
          <button type="button" onClick={installer}>
            Installer
          </button>
        )}
        <button type="button" onClick={fermer}>
          Plus tard
        </button>
      </div>
    </div>
  );
}
