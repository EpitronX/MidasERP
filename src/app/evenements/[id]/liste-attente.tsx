"use client";

import { useEffect, useState } from "react";

type LigneListeAttente = {
  id: string;
  nom: string;
  email: string | null;
  telephone: string | null;
  notifieLe: string | null;
  expireLe: string | null;
  placeAttribueeLe: string | null;
  jeton: string;
};

// Gestion de la liste d'attente d'un événement (Flash Seat Release) :
// inscription dans l'ordre d'arrivée, et affichage du statut de chaque
// ligne après une vague de libération (voir POST /api/billets/[id]/annuler).
export default function ListeAttenteEvenement({
  evenementId,
}: {
  evenementId: string;
}) {
  const [liste, setListe] = useState<LigneListeAttente[]>([]);
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [telephone, setTelephone] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);

  function recharger() {
    fetch(`/api/liste-attente?evenementId=${evenementId}`)
      .then((r) => (r.ok ? r.json() : []))
      .then(setListe)
      .catch(() => setListe([]));
  }

  useEffect(recharger, [evenementId]);

  async function ajouter(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);
    const reponse = await fetch("/api/liste-attente", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        evenementId,
        nom,
        email: email || null,
        telephone: telephone || null,
      }),
    });
    if (!reponse.ok) {
      setErreur("Impossible d'ajouter à la liste d'attente.");
      return;
    }
    setNom("");
    setEmail("");
    setTelephone("");
    recharger();
  }

  function statut(ligne: LigneListeAttente): string {
    if (ligne.placeAttribueeLe) return "Place attribuée";
    if (ligne.expireLe && new Date(ligne.expireLe).getTime() < Date.now())
      return "Notifié, expiré";
    if (ligne.notifieLe) return "Notifié, en attente de réclamation";
    return "En attente";
  }

  return (
    <section>
      <h2>Liste d&apos;attente</h2>
      <form onSubmit={ajouter}>
        <label>
          Nom
          <input value={nom} onChange={(e) => setNom(e.target.value)} required />
        </label>
        <label>
          E-mail (facultatif)
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label>
          Téléphone (facultatif)
          <input value={telephone} onChange={(e) => setTelephone(e.target.value)} />
        </label>
        {erreur && <p role="alert">{erreur}</p>}
        <button type="submit">Ajouter à la liste d&apos;attente</button>
      </form>

      {liste.length > 0 && (
        <ul>
          {liste.map((ligne) => (
            <li key={ligne.id}>
              {ligne.nom} — {statut(ligne)}
              {ligne.notifieLe && !ligne.placeAttribueeLe && (
                <> — <code>/liste-attente/reclamer/{ligne.jeton}</code></>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
