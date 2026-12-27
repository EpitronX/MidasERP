"use client";

import { useState } from "react";
import "altcha";

type Evenement = { id: string; nom: string; date: string; lieuNom: string | null };

// Widget ALTCHA : élément personnalisé enregistré par l'import "altcha"
// ci-dessus (open-source, sans mesure d'audience). Déclaré en JSX via
// React.createElement car TypeScript ne connaît pas <altcha-widget>.
function WidgetAltcha(props: { onEtatChange: (payload: string | null) => void }) {
  return (
    // @ts-expect-error -- élément personnalisé non typé par React
    <altcha-widget
      challengeurl="/api/altcha-challenge"
      hidelogo
      hidefooter
      onstatechange={(event: CustomEvent<{ payload?: string; state: string }>) => {
        props.onEtatChange(
          event.detail.state === "verified" ? (event.detail.payload ?? null) : null,
        );
      }}
    />
  );
}

export default function ReservationForm({ evenements }: { evenements: Evenement[] }) {
  const [evenementId, setEvenementId] = useState(evenements[0]?.id ?? "");
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [telephone, setTelephone] = useState("");
  const [accepteEmails, setAccepteEmails] = useState(false);
  const [altchaPayload, setAltchaPayload] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [confirme, setConfirme] = useState(false);
  const [envoiEnCours, setEnvoiEnCours] = useState(false);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    if (!altchaPayload) {
      setErreur("Merci de valider la vérification anti-robot avant d'envoyer.");
      return;
    }

    setEnvoiEnCours(true);
    try {
      const response = await fetch("/api/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          evenementId,
          contact: { nom, email, telephone, accepteEmails },
          altchaPayload,
        }),
      });

      if (!response.ok) {
        const corps = await response.json().catch(() => null);
        setErreur(corps?.error ?? "La réservation n'a pas pu être enregistrée.");
        return;
      }

      setConfirme(true);
    } finally {
      setEnvoiEnCours(false);
    }
  }

  if (confirme) {
    return <p role="status">Votre réservation est enregistrée. Vous recevrez une confirmation si vous avez indiqué votre e-mail.</p>;
  }

  return (
    <form onSubmit={soumettre} aria-describedby={erreur ? "reservation-erreur" : undefined}>
      <label htmlFor="reservation-evenement">
        Événement
        <select
          id="reservation-evenement"
          value={evenementId}
          onChange={(e) => setEvenementId(e.target.value)}
          required
        >
          {evenements.map((evenement) => (
            <option key={evenement.id} value={evenement.id}>
              {evenement.date} — {evenement.nom}
              {evenement.lieuNom ? ` (${evenement.lieuNom})` : ""}
            </option>
          ))}
        </select>
      </label>
      <label htmlFor="reservation-nom">
        Nom
        <input
          id="reservation-nom"
          value={nom}
          onChange={(e) => setNom(e.target.value)}
          required
          autoComplete="name"
        />
      </label>
      <label htmlFor="reservation-email">
        E-mail
        <input
          id="reservation-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
        />
      </label>
      <label htmlFor="reservation-telephone">
        Téléphone
        <input
          id="reservation-telephone"
          type="tel"
          value={telephone}
          onChange={(e) => setTelephone(e.target.value)}
          autoComplete="tel"
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={accepteEmails}
          onChange={(e) => setAccepteEmails(e.target.checked)}
        />
        J&apos;accepte de recevoir des e-mails de l&apos;association
      </label>
      <WidgetAltcha onEtatChange={setAltchaPayload} />
      {erreur && (
        <p role="alert" id="reservation-erreur">
          {erreur}
        </p>
      )}
      <button type="submit" disabled={envoiEnCours || !altchaPayload}>
        {envoiEnCours ? "Envoi…" : "Réserver"}
      </button>
    </form>
  );
}
