"use client";

import { useEffect, useState } from "react";

export default function AccessibilitePage() {
  const [policeDyslexie, setPoliceDyslexie] = useState(false);
  const [paletteDaltonisme, setPaletteDaltonisme] = useState(false);
  const [charge, setCharge] = useState(false);
  const [enregistre, setEnregistre] = useState(false);

  useEffect(() => {
    fetch("/api/preferences-affichage")
      .then((r) => r.json())
      .then((d) => {
        setPoliceDyslexie(Boolean(d.policeDyslexie));
        setPaletteDaltonisme(Boolean(d.paletteDaltonisme));
        setCharge(true);
      });
  }, []);

  async function enregistrer(
    valeurs: Partial<{ policeDyslexie: boolean; paletteDaltonisme: boolean }>,
  ) {
    const prochain = {
      policeDyslexie,
      paletteDaltonisme,
      ...valeurs,
    };
    setPoliceDyslexie(prochain.policeDyslexie);
    setPaletteDaltonisme(prochain.paletteDaltonisme);
    await fetch("/api/preferences-affichage", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(prochain),
    });
    setEnregistre(true);
    // Les classes a11y-* sont posées côté serveur (src/app/layout.tsx) : le
    // rechargement applique immédiatement la préférence à toute la page.
    setTimeout(() => window.location.reload(), 400);
  }

  if (!charge) return null;

  return (
    <main>
      <h1>Accessibilité sensorielle</h1>
      <p>
        Ces préférences sont personnelles et s&apos;appliquent uniquement à
        votre propre affichage.
      </p>
      <label style={{ display: "block", marginBottom: "1rem" }}>
        <input
          type="checkbox"
          checked={policeDyslexie}
          onChange={(e) => enregistrer({ policeDyslexie: e.target.checked })}
        />{" "}
        Police adaptée à la dyslexie (OpenDyslexic, espacement accru)
      </label>
      <label style={{ display: "block" }}>
        <input
          type="checkbox"
          checked={paletteDaltonisme}
          onChange={(e) => enregistrer({ paletteDaltonisme: e.target.checked })}
        />{" "}
        Palette adaptée au daltonisme (formes et icônes distinctes des couleurs)
      </label>
      {enregistre && <p role="status">Préférences enregistrées.</p>}
    </main>
  );
}
