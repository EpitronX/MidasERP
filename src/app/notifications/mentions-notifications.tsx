"use client";

import { useEffect, useState } from "react";
import { segmenterCorpsMessage } from "@/lib/chatter";

type Mention = {
  id: string;
  luLe: string | null;
  createdAt: string;
  entiteType: string;
  entiteId: string;
  corps: string;
  auteurNom: string;
};

const LIBELLE_ENTITE: Record<string, string> = {
  contact: "Contact",
  adherent: "Adhérent",
  artiste: "Artiste",
  evenement: "Événement",
  paiement: "Paiement",
};

const CHEMIN_ENTITE: Record<string, string> = {
  contact: "/contacts",
  adherent: "/adherents",
  artiste: "/artistes",
  evenement: "/evenements",
  paiement: "/paiements",
};

export default function MentionsNotifications() {
  const [mentions, setMentions] = useState<Mention[] | null>(null);

  useEffect(() => {
    fetch("/api/chatter/mentions")
      .then((r) => (r.ok ? r.json() : []))
      .then(setMentions);
  }, []);

  async function marquerLue(id: string) {
    await fetch(`/api/chatter/mentions/${id}/lu`, { method: "POST" });
    setMentions(
      (m) =>
        m?.map((mention) =>
          mention.id === id
            ? { ...mention, luLe: new Date().toISOString() }
            : mention,
        ) ?? null,
    );
  }

  return (
    <section>
      <h2>Mentions</h2>
      {mentions === null && <p>Chargement…</p>}
      {mentions?.length === 0 && <p>Aucune mention pour le moment.</p>}
      <ul>
        {mentions?.map((mention) => (
          <li key={mention.id}>
            <p>
              <strong>{mention.auteurNom}</strong> vous a mentionné·e sur{" "}
              {LIBELLE_ENTITE[mention.entiteType] ?? mention.entiteType} ·{" "}
              {new Date(mention.createdAt).toLocaleString("fr-FR")}
              {!mention.luLe && " · non lu"}
            </p>
            <p>
              {segmenterCorpsMessage(mention.corps).map((segment, index) =>
                segment.type === "mention" ? (
                  <span key={index}>@{segment.nomAffiche}</span>
                ) : (
                  <span key={index}>{segment.valeur}</span>
                ),
              )}
            </p>
            <a
              href={`${CHEMIN_ENTITE[mention.entiteType] ?? ""}/${mention.entiteId}`}
              onClick={() => marquerLue(mention.id)}
            >
              Voir la fiche
            </a>
            {!mention.luLe && (
              <button type="button" onClick={() => marquerLue(mention.id)}>
                Marquer comme lu
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
