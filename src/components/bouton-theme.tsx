"use client";

import type { Theme } from "@/lib/theme";

// Bascule clair/sombre (D6), pour tous les utilisateurs quel que soit le
// palier. Le thème créatif payant (D7) n'est pas concerné : il garde son
// identité scène/néon fixe.
export default function BoutonTheme({ theme }: { theme: Theme }) {
  function basculer() {
    const suivant: Theme = theme === "sombre" ? "clair" : "sombre";
    document.cookie = `theme=${suivant}; path=/; max-age=31536000`;
    window.location.reload();
  }

  return (
    <button type="button" className="bouton-theme" onClick={basculer}>
      {theme === "sombre" ? "Mode clair" : "Mode sombre"}
    </button>
  );
}
