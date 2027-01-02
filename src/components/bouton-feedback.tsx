"use client";

import { useRef, useState } from "react";

type Etat = "repos" | "envoi" | "envoye" | "erreur";

// Bouton discret de retour utilisateur (Kaizen / amélioration continue) :
// stocke le message dans demandesAmelioration avec la page d'origine,
// l'équipe est notifiée par e-mail (voir src/app/api/public/demandes-
// amelioration/route.ts et src/lib/notification-feedback.ts). Le rôle de
// l'auteur est déduit côté serveur de sa session, jamais envoyé ici.
export default function BoutonFeedback() {
  const boiteDialogue = useRef<HTMLDialogElement>(null);
  const [message, setMessage] = useState("");
  const [etat, setEtat] = useState<Etat>("repos");

  function ouvrir() {
    setEtat("repos");
    boiteDialogue.current?.showModal();
  }

  function fermer() {
    boiteDialogue.current?.close();
    setMessage("");
    setEtat("repos");
  }

  async function envoyer(evenement: React.FormEvent) {
    evenement.preventDefault();
    if (!message.trim()) return;

    setEtat("envoi");
    try {
      const reponse = await fetch("/api/public/demandes-amelioration", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titre: "Retour utilisateur",
          description: message,
          page: window.location.pathname,
        }),
      });

      if (!reponse.ok) throw new Error("Échec de l'envoi");
      setEtat("envoye");
    } catch {
      setEtat("erreur");
    }
  }

  return (
    <>
      <button
        type="button"
        className="bouton-feedback"
        onClick={ouvrir}
        aria-label="Donner un avis sur cette page"
      >
        Avis
      </button>

      <dialog ref={boiteDialogue} className="bouton-feedback__dialogue">
        {etat === "envoye" ? (
          <div>
            <p>Merci, votre retour a bien été transmis à l&apos;équipe.</p>
            <button type="button" onClick={fermer}>
              Fermer
            </button>
          </div>
        ) : (
          <form onSubmit={envoyer}>
            <h2>Un avis, une suggestion ?</h2>
            <label htmlFor="bouton-feedback-message">
              Décrivez ce qui vous gêne ou ce qui pourrait être amélioré.
            </label>
            <textarea
              id="bouton-feedback-message"
              value={message}
              onChange={(evenement) => setMessage(evenement.target.value)}
              rows={4}
              maxLength={5000}
              required
            />
            {etat === "erreur" && (
              <p role="alert">
                L&apos;envoi a échoué, réessayez dans un instant.
              </p>
            )}
            <div className="bouton-feedback__actions">
              <button type="button" onClick={fermer}>
                Annuler
              </button>
              <button type="submit" disabled={etat === "envoi"}>
                {etat === "envoi" ? "Envoi…" : "Envoyer"}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
