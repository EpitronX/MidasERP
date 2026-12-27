"use client";

import { useEffect, useState } from "react";

type Preferences = { financier: boolean; billetterie: boolean };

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
      .catch(() => setPreferences({ financier: true, billetterie: true }));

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

  async function changerPreference(cle: keyof Preferences, valeur: boolean) {
    const suivantes = { ...(preferences ?? { financier: true, billetterie: true }), [cle]: valeur };
    setPreferences(suivantes);
    await fetch("/api/push/preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(suivantes),
    });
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
