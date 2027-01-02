"use client";

import { useEffect, useRef, useState } from "react";
import {
  jetonMention,
  segmenterCorpsMessage,
  type ChatterEntiteType,
} from "@/lib/chatter";

type Mentionnable = { id: string; nom: string };

type PieceJointe = { id: string; nomOriginal: string; tailleOctets: number };

type Message = {
  id: string;
  corps: string;
  createdAt: string;
  auteurId: string;
  auteurNom: string;
  piecesJointes: PieceJointe[];
};

// Chatter (fil d'activité + commentaires internes, choix D-CHAT1/D-CHAT2) :
// un seul composant générique, branché sur la fiche via entiteType +
// entiteId (voir src/lib/chatter.ts pour la liste des fiches couvertes).
export default function Chatter({
  entiteType,
  entiteId,
}: {
  entiteType: ChatterEntiteType;
  entiteId: string;
}) {
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [mentionnables, setMentionnables] = useState<Mentionnable[]>([]);
  const [corps, setCorps] = useState("");
  const [fichiers, setFichiers] = useState<File[]>([]);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoiEnCours, setEnvoiEnCours] = useState(false);
  const [suggestion, setSuggestion] = useState<{
    debut: number;
    requete: string;
  } | null>(null);
  const zoneTexteRef = useRef<HTMLTextAreaElement>(null);

  async function chargerFil() {
    const reponse = await fetch(
      `/api/chatter?entiteType=${entiteType}&entiteId=${entiteId}`,
    );
    if (reponse.ok) {
      setMessages(await reponse.json());
    }
  }

  useEffect(() => {
    chargerFil();
    fetch("/api/utilisateurs/mentionnables")
      .then((r) => (r.ok ? r.json() : []))
      .then(setMentionnables);
  }, [entiteType, entiteId]);

  function gererChangementTexte(valeur: string, curseur: number) {
    setCorps(valeur);

    const avantCurseur = valeur.slice(0, curseur);
    const indexArobase = avantCurseur.lastIndexOf("@");
    if (indexArobase === -1) {
      setSuggestion(null);
      return;
    }
    const requete = avantCurseur.slice(indexArobase + 1);
    if (/[\s[\](]/.test(requete)) {
      setSuggestion(null);
      return;
    }
    setSuggestion({ debut: indexArobase, requete });
  }

  function choisirMention(utilisateur: Mentionnable) {
    if (!suggestion) return;
    const curseur = zoneTexteRef.current?.selectionStart ?? corps.length;
    const avant = corps.slice(0, suggestion.debut);
    const apres = corps.slice(curseur);
    const nouveauCorps = `${avant}${jetonMention(utilisateur.id, utilisateur.nom)} ${apres}`;
    setCorps(nouveauCorps);
    setSuggestion(null);
    zoneTexteRef.current?.focus();
  }

  async function envoyer(event: React.FormEvent) {
    event.preventDefault();
    if (!corps.trim()) return;
    setErreur(null);
    setEnvoiEnCours(true);

    try {
      const reponse = await fetch(
        `/api/chatter?entiteType=${entiteType}&entiteId=${entiteId}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ corps }),
        },
      );
      if (!reponse.ok) {
        setErreur("Impossible d'envoyer le message.");
        return;
      }
      const message = await reponse.json();

      for (const fichier of fichiers) {
        const formulaire = new FormData();
        formulaire.append("fichier", fichier);
        await fetch(`/api/chatter/${message.id}/pieces-jointes`, {
          method: "POST",
          body: formulaire,
        });
      }

      setCorps("");
      setFichiers([]);
      await chargerFil();
    } finally {
      setEnvoiEnCours(false);
    }
  }

  const suggestionsFiltrees = suggestion
    ? mentionnables
        .filter((u) =>
          u.nom.toLowerCase().includes(suggestion.requete.toLowerCase()),
        )
        .slice(0, 8)
    : [];

  return (
    <section className="chatter" aria-label="Fil d'activité et commentaires">
      <h2>Activité</h2>

      <ul className="chatter__fil">
        {messages === null && <li>Chargement…</li>}
        {messages?.length === 0 && <li>Aucun message pour le moment.</li>}
        {messages?.map((message) => (
          <li key={message.id} className="chatter__message">
            <p className="chatter__meta">
              <strong>{message.auteurNom}</strong>
              {" · "}
              {new Date(message.createdAt).toLocaleString("fr-FR")}
            </p>
            <p>
              {segmenterCorpsMessage(message.corps).map((segment, index) =>
                segment.type === "mention" ? (
                  <span key={index} className="chatter__mention">
                    @{segment.nomAffiche}
                  </span>
                ) : (
                  <span key={index}>{segment.valeur}</span>
                ),
              )}
            </p>
            {message.piecesJointes.length > 0 && (
              <ul className="chatter__pieces-jointes">
                {message.piecesJointes.map((piece) => (
                  <li key={piece.id}>
                    <a
                      href={`/api/chatter/pieces-jointes/${piece.id}/fichier`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {piece.nomOriginal}
                    </a>{" "}
                    ({Math.round(piece.tailleOctets / 1024)} Ko)
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>

      <form onSubmit={envoyer} className="chatter__composer">
        <div className="chatter__zone-texte">
          <textarea
            ref={zoneTexteRef}
            value={corps}
            onChange={(e) =>
              gererChangementTexte(e.target.value, e.target.selectionStart)
            }
            placeholder="Écrire un commentaire… utilisez @ pour mentionner quelqu'un"
            rows={3}
          />
          {suggestion && suggestionsFiltrees.length > 0 && (
            <ul className="chatter__suggestions">
              {suggestionsFiltrees.map((utilisateur) => (
                <li key={utilisateur.id}>
                  <button type="button" onClick={() => choisirMention(utilisateur)}>
                    {utilisateur.nom}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <label>
          Pièce jointe (pdf, jpeg, png)
          <input
            type="file"
            accept="application/pdf,image/jpeg,image/png"
            multiple
            onChange={(e) => setFichiers(Array.from(e.target.files ?? []))}
          />
        </label>
        {erreur && <p role="alert">{erreur}</p>}
        <button type="submit" disabled={envoiEnCours || !corps.trim()}>
          Envoyer
        </button>
      </form>
    </section>
  );
}
