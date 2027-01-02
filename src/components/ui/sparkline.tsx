import type { SVGAttributes } from "react";

import { calcPointsSparkline } from "@/lib/sparkline";

export type SparklineProps = {
  /** Série de valeurs numériques (ordre chronologique). */
  valeurs: number[];
  /** Largeur du SVG en px (défaut 120). */
  largeur?: number;
  /** Hauteur du SVG en px (défaut 32). */
  hauteur?: number;
  /** Marge intérieure en px (défaut 2). */
  padding?: number;
  /** Libellé accessible. Si absent, la sparkline est décorative (aria-hidden). */
  ariaLabel?: string;
  /** Classe CSS additionnelle. */
  className?: string;
} & Omit<SVGAttributes<SVGSVGElement>, "children" | "width" | "height" | "viewBox">;

/**
 * Sparkline SVG statique (Server Component, sans animation).
 * Utilise calcPointsSparkline (pure) et un trait tokenisé (--accent-lien).
 * Décorative par défaut ; fournir `ariaLabel` pour une description accessible.
 */
export function Sparkline({
  valeurs,
  largeur = 120,
  hauteur = 32,
  padding = 2,
  ariaLabel,
  className,
  ...rest
}: SparklineProps) {
  const points = calcPointsSparkline(valeurs, largeur, hauteur, padding);
  const decorative = !ariaLabel;

  return (
    <svg
      width={largeur}
      height={hauteur}
      viewBox={`0 0 ${largeur} ${hauteur}`}
      className={className}
      aria-hidden={decorative ? true : undefined}
      role={decorative ? undefined : "img"}
      aria-label={ariaLabel}
      focusable="false"
      {...rest}
    >
      {points ? (
        <polyline
          points={points}
          fill="none"
          stroke="var(--accent-lien)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}
    </svg>
  );
}
