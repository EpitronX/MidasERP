"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  /** Valeur finale affichée (ex. "12", "1 234"). Animée si numérique. */
  valeur: string;
  /** Durée d'animation en ms (défaut 700). Ignorée si prefers-reduced-motion. */
  dureeMs?: number;
};

type NombreParse = {
  cible: number;
  decimals: number;
  /** Formatage fr-FR groupé (espaces) détecté dans la valeur d'origine. */
  groupeMilliers: boolean;
};

function parseNombre(valeur: string): NombreParse | null {
  const brut = valeur.trim();
  if (brut.length === 0) return null;

  // Nombre entier simple : "0", "12", "-3"
  if (/^-?\d+$/.test(brut)) {
    return { cible: Number(brut), decimals: 0, groupeMilliers: false };
  }

  // Nombre fr-FR avec espaces milliers : "1 234", "1\u00A0234"
  const sansEspaces = brut.replace(/[\s\u00A0\u202F]/g, "");
  if (/^-?\d+$/.test(sansEspaces) && brut !== sansEspaces) {
    return { cible: Number(sansEspaces), decimals: 0, groupeMilliers: true };
  }

  // Nombre décimal fr-FR "1 234,56" ou "12,5"
  const normaliseDecimal = sansEspaces.replace(",", ".");
  if (/^-?\d+\.\d+$/.test(normaliseDecimal)) {
    const decimals = (normaliseDecimal.split(".")[1] ?? "").length;
    return { cible: Number(normaliseDecimal), decimals, groupeMilliers: brut !== sansEspaces.replace(".", ",") };
  }

  return null;
}

function formaterNombre(valeur: number, parse: NombreParse): string {
  if (parse.decimals > 0) {
    return valeur.toLocaleString("fr-FR", {
      minimumFractionDigits: parse.decimals,
      maximumFractionDigits: parse.decimals,
    });
  }
  if (parse.groupeMilliers) {
    return Math.round(valeur).toLocaleString("fr-FR");
  }
  return String(Math.round(valeur));
}

function easeOut(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function prefereMouvementReduit(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Compteur KPI avec animation count-up sobre.
 * - Anime uniquement les valeurs numériques (fallback affichage direct sinon).
 * - prefers-reduced-motion: reduce => valeur finale immédiate, sans animation.
 * - Déclenchement au montage / visibilité (IntersectionObserver).
 */
export function CompteurKpi({ valeur, dureeMs = 700 }: Props) {
  const parse = parseNombre(valeur);
  const [affiche, setAffiche] = useState<string>(valeur);
  const ref = useRef<HTMLSpanElement | null>(null);
  const aAnime = useRef(false);

  useEffect(() => {
    aAnime.current = false;

    // Valeur non numérique : affichage direct (pas d'animation).
    if (!parse) {
      setAffiche(valeur);
      return;
    }

    // Mouvement réduit : valeur finale immédiate.
    if (prefereMouvementReduit()) {
      setAffiche(formaterNombre(parse.cible, parse));
      return;
    }

    const noeud = ref.current;
    if (!noeud) {
      setAffiche(formaterNombre(parse.cible, parse));
      return;
    }

    let rafId = 0;
    let debut: number | null = null;

    const lancer = () => {
      if (aAnime.current) return;
      aAnime.current = true;
      debut = null;
      const cible = parse.cible;
      const duree = Math.max(0, dureeMs);

      if (cible === 0 || duree === 0) {
        setAffiche(formaterNombre(cible, parse));
        return;
      }

      // Démarre à 0 pour l'effet count-up (valeur finale conservée au SSR).
      setAffiche(formaterNombre(0, parse));

      const tick = (timestamp: number) => {
        if (debut === null) debut = timestamp;
        const ecoule = timestamp - debut;
        const t = Math.min(1, ecoule / duree);
        const courant = cible * easeOut(t);
        setAffiche(formaterNombre(courant, parse));
        if (t < 1) {
          rafId = window.requestAnimationFrame(tick);
        } else {
          setAffiche(formaterNombre(cible, parse));
        }
      };

      rafId = window.requestAnimationFrame(tick);
    };

    // Démarre quand visible (évite d'animer hors écran).
    if (typeof IntersectionObserver === "undefined") {
      lancer();
      return () => window.cancelAnimationFrame(rafId);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          lancer();
          observer.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    observer.observe(noeud);

    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(rafId);
    };
  }, [valeur, dureeMs]);

  return <span ref={ref}>{affiche}</span>;
}

export default CompteurKpi;
