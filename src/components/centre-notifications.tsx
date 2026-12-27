"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

type Notification = {
  id: string;
  categorie: string;
  titre: string;
  corps: string;
  url: string | null;
  lu: boolean;
  createdAt: string;
};

// Rafraîchissement périodique plutôt qu'un flux en direct (choix D2 du
// 27/12/2026) : pas d'infrastructure temps réel (SSE/WebSocket) existante
// dans le repo, et 30s suffit largement pour un ERP associatif.
const INTERVALLE_MS = 30_000;

export default function CentreNotifications() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [nonLues, setNonLues] = useState(0);
  const [ouvert, setOuvert] = useState(false);
  const conteneurRef = useRef<HTMLDivElement>(null);

  async function rafraichir() {
    try {
      const reponse = await fetch("/api/notifications");
      if (!reponse.ok) return;
      const donnees = await reponse.json();
      setNotifications(donnees.notifications);
      setNonLues(donnees.nonLues);
    } catch {
      // Échec silencieux : la cloche garde simplement son dernier état
      // connu, sans jamais bloquer le reste de l'application.
    }
  }

  useEffect(() => {
    rafraichir();
    const intervalle = setInterval(rafraichir, INTERVALLE_MS);
    return () => clearInterval(intervalle);
  }, []);

  useEffect(() => {
    function fermerSiExterieur(evenement: MouseEvent) {
      if (!conteneurRef.current?.contains(evenement.target as Node)) {
        setOuvert(false);
      }
    }
    document.addEventListener("mousedown", fermerSiExterieur);
    return () => document.removeEventListener("mousedown", fermerSiExterieur);
  }, []);

  async function marquerLue(id: string) {
    setNotifications((liste) =>
      liste.map((n) => (n.id === id ? { ...n, lu: true } : n)),
    );
    setNonLues((n) => Math.max(0, n - 1));
    await fetch(`/api/notifications/${id}`, { method: "PATCH" });
  }

  async function toutMarquerLu() {
    setNotifications((liste) => liste.map((n) => ({ ...n, lu: true })));
    setNonLues(0);
    await fetch("/api/notifications/tout-lire", { method: "POST" });
  }

  return (
    <div className="centre-notifications" ref={conteneurRef}>
      <button
        type="button"
        className="centre-notifications__cloche"
        aria-label={`Notifications${nonLues > 0 ? ` (${nonLues} non lues)` : ""}`}
        onClick={() => setOuvert((v) => !v)}
      >
        🔔
        {nonLues > 0 && (
          <span className="centre-notifications__compteur">
            {nonLues > 99 ? "99+" : nonLues}
          </span>
        )}
      </button>

      {ouvert && (
        <div className="centre-notifications__panneau" role="menu">
          <div className="centre-notifications__entete">
            <strong>Notifications</strong>
            {nonLues > 0 && (
              <button type="button" onClick={toutMarquerLu}>
                Tout marquer comme lu
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <p className="centre-notifications__vide">Aucune notification.</p>
          ) : (
            <ul>
              {notifications.map((notification) => (
                <li
                  key={notification.id}
                  className={
                    notification.lu
                      ? "centre-notifications__item"
                      : "centre-notifications__item centre-notifications__item--non-lue"
                  }
                >
                  <Link
                    href={notification.url ?? "/notifications"}
                    onClick={() => !notification.lu && marquerLue(notification.id)}
                  >
                    <strong>{notification.titre}</strong>
                    <span>{notification.corps}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <Link href="/notifications" className="centre-notifications__tout-voir">
            Voir toutes les notifications et préférences
          </Link>
        </div>
      )}
    </div>
  );
}
