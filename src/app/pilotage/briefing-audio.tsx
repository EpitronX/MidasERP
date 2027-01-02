"use client";

import { useState } from "react";

type EtatBriefing = "repos" | "chargement" | "lecture" | "erreur";

// Lecture audio du briefing matinal (trésorerie, réservations du jour,
// échéances imminentes) via la synthèse vocale intégrée au navigateur
// (window.speechSynthesis) : rien n'est envoyé à un service tiers, le
// texte reste sur le poste de l'utilisateur pendant la lecture. Un moteur
// TTS local dédié (type Piper) pourrait remplacer cette lecture plus tard
// en consommant le même texte, sans changer l'API /api/briefing-matinal.
export function BriefingAudio() {
  const [etat, setEtat] = useState<EtatBriefing>("repos");
  const [texte, setTexte] = useState<string | null>(null);

  async function lireLeBriefing() {
    if (etat === "lecture") {
      window.speechSynthesis.cancel();
      setEtat("repos");
      return;
    }

    setEtat("chargement");
    try {
      const reponse = await fetch("/api/briefing-matinal");
      if (!reponse.ok) throw new Error("Échec du chargement du briefing");
      const donnees = await reponse.json();
      setTexte(donnees.texte as string);

      if (!("speechSynthesis" in window)) {
        setEtat("erreur");
        return;
      }

      const parole = new SpeechSynthesisUtterance(donnees.texte as string);
      parole.lang = "fr-FR";
      parole.onend = () => setEtat("repos");
      parole.onerror = () => setEtat("erreur");
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(parole);
      setEtat("lecture");
    } catch {
      setEtat("erreur");
    }
  }

  return (
    <div className="tableau-bord__briefing-audio">
      <button type="button" onClick={lireLeBriefing}>
        {etat === "lecture"
          ? "Arrêter le briefing"
          : etat === "chargement"
            ? "Préparation du briefing…"
            : "Écouter le briefing du matin"}
      </button>
      {etat === "erreur" && (
        <p role="alert">
          La lecture audio n&apos;est pas disponible sur ce navigateur. Texte du
          briefing : {texte}
        </p>
      )}
    </div>
  );
}
