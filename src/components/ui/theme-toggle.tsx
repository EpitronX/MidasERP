"use client";

import { useEffect, useState } from "react";

type Theme = "dark" | "light";

const STORAGE_KEY = "midaserp-theme";

function lireThemeStocke(): Theme {
  if (typeof window === "undefined") return "dark";
  return window.localStorage.getItem(STORAGE_KEY) === "light" ? "light" : "dark";
}

function appliquerTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === "light") {
    root.setAttribute("data-theme", "light");
  } else {
    root.removeAttribute("data-theme");
  }
}

/**
 * Bascule thème sombre/clair (dark = défaut).
 * Persistance localStorage ("midaserp-theme") ; applique/retire data-theme="light".
 * Note : sans script critique dans le layout (hors périmètre), un léger flash peut
 * apparaître au chargement quand le thème clair est mémorisé (FOUC mineur).
 */
export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("dark");

  useEffect(() => {
    const courant = lireThemeStocke();
    setTheme(courant);
    appliquerTheme(courant);
  }, []);

  function basculer() {
    const suivant: Theme = theme === "dark" ? "light" : "dark";
    setTheme(suivant);
    appliquerTheme(suivant);
    window.localStorage.setItem(STORAGE_KEY, suivant);
  }

  const estClair = theme === "light";
  const libelle = estClair ? "Passer en thème sombre" : "Passer en thème clair";

  return (
    <button
      type="button"
      className="btn-ghost btn-sm cut-xs"
      onClick={basculer}
      aria-label={libelle}
      aria-pressed={estClair}
      title={libelle}
    >
      <span aria-hidden="true">{estClair ? "☀" : "☾"}</span>
    </button>
  );
}
