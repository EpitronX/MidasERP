"use client";

import { useEffect, useState } from "react";

type ModeNotification = "temps_reel" | "resume_quotidien";
type Preferences = {
  financier: boolean;
  billetterie: boolean;
  mode: ModeNotification;
};

const DEFAUT: Preferences = {
  financier: true,
  billetterie: true,
  mode: "temps_reel",
};

function convertirClePublique(clePublique: string): Uint8Array {
  const base64 = (clePublique + "=".repeat((4 - (clePublique.length % 4)) % 4))
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const brut = window.atob(base64);
  return Uint8Array.from([...brut].map((c) => c.charCodeAt(0)));
}

export default function PreferencesNotifications() {
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const [abonne, setAbonne] = useState(false);
  const [disponible, setDisponible] = useState(true);
  const [enCours, setEnCours] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      setDisponible(false);
      return;
    }

    fetch("/api/push/preferences")
      .then((r) => r.json())
      .then(setPreferences)
      .catch(() => setPreferences(DEFAUT));

    navigator.serviceWorker.ready
      .then((inscription) => inscription.pushManager.getSubscription())
      .then((abonnement) => setAbonne(Boolean(abonnement)))
      .catch(() => {});
  }, []);

  async function activer() {
    setEnCours(true);
    setMessage(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setMessage("Permission refusée : les notifications resteront désactivées.");
        return;
      }

      const { clePublique } = await fetch("/api/push/cle-publique").then((r) =>
        r.json(),
      );
      if (!clePublique) {
        setMessage("Les notifications ne sont pas configurées sur ce serveur.");
        return;
      }

      const inscription = await navigator.serviceWorker.ready;
      const abonnement = await inscription.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: convertirClePublique(clePublique) as BufferSource,
      });

      await fetch("/api/push/abonnement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(abonnement.toJSON()),
      });

      setAbonne(true);
    } catch {
      setMessage("Impossible d'activer les notifications sur cet appareil.");
    } finally {
      setEnCours(false);
    }
  }

  async function desactiver() {
    setEnCours(true);
    try {
      const inscription = await navigator.serviceWorker.ready;
      const abonnement = await inscription.pushManager.getSubscription();
      if (abonnement) {
        await fetch("/api/push/abonnement", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: abonnement.endpoint }),
        });
        await abonnement.unsubscribe();
      }
      setAbonne(false);
    } finally {
      setEnCours(false);
    }
  }

  async function sauvegarder(suivantes: Preferences) {
    setPreferences(suivantes);
    await fetch("/api/push/preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(suivantes),
    });
  }

  function changerPreference(cle: "financier" | "billetterie", valeur: boolean) {
    sauvegarder({
      ...(preferences ?? DEFAUT),
      [cle]: valeur,
    });
  }

  function changerMode(mode: ModeNotification) {
    sauvegarder({ ...(preferences ?? DEFAUT), mode });
  }

  if (!disponible) {
    return <p>Les notifications ne sont pas prises en charge sur cet appareil.</p>;
  }

  return (
    <section>
      {message && <p role="alert">{message}</p>}

      {!abonne ? (
        <button type="button" onClick={activer} disabled={enCours}>
          Activer les notifications sur cet appareil
        </button>
      ) : (
        <>
          <p>Notifications activées sur cet appareil.</p>
          <button type="button" onClick={desactiver} disabled={enCours}>
            Désactiver sur cet appareil
          </button>
        </>
      )}

      {preferences && (
        <fieldset>
          <legend>Mode de réception</legend>
          <label>
            <input
              type="radio"
              name="mode-notification"
              checked={preferences.mode === "temps_reel"}
              onChange={() => changerMode("temps_reel")}
            />{" "}
            Temps réel (notification dès qu'un évènement survient)
          </label>
          <br />
          <label>
            <input
              type="radio"
              name="mode-notification"
              checked={preferences.mode === "resume_quotidien"}
              onChange={() => changerMode("resume_quotidien")}
            />{" "}
            Résumé quotidien unique par email
          </label>
        </fieldset>
      )}

      {preferences && (
        <fieldset>
          <legend>Catégories</legend>
          <label>
            <input
              type="checkbox"
              checked={preferences.financier}
              onChange={(e) => changerPreference("financier", e.target.checked)}
            />{" "}
            Échéances &amp; paiements
          </label>
          <br />
          <label>
            <input
              type="checkbox"
              checked={preferences.billetterie}
              onChange={(e) => changerPreference("billetterie", e.target.checked)}
            />{" "}
            Billetterie &amp; évènements
          </label>
        </fieldset>
      )}
    </section>
  );
}
