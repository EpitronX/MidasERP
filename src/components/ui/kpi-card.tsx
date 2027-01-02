import type { CSSProperties, ReactNode } from "react";

import { Sparkline } from "./sparkline";

export type KpiDeltaSens = "up" | "down";

export type KpiCardProps = {
  /** Libellé du KPI (affiché en majuscules discrètes). */
  label: string;
  /** Valeur principale (affichée en Bebas Neue via .kpi-display). */
  value: ReactNode;
  /** Variation optionnelle (ex. "+12 %", "-3 pts"). */
  delta?: string;
  /** Sens de la variation : up = positif (token --ok), down = négatif (token --bad). */
  deltaSens?: KpiDeltaSens;
  /** Série numérique optionnelle pour la sparkline. */
  serie?: number[];
  /** Libellé accessible de la sparkline (sinon décorative). */
  serieLabel?: string;
  /** Icône optionnelle affichée avant le libellé. */
  icon?: ReactNode;
  /** Classe CSS additionnelle sur le conteneur. */
  className?: string;
};

const DELTA_STYLE: Record<KpiDeltaSens, CSSProperties> = {
  up: { color: "var(--ok)" },
  down: { color: "var(--bad)" },
};

/**
 * Carte KPI maquette (Server Component).
 * Valeur en .kpi-display (Bebas Neue), label discret, delta colorée par token,
 * sparkline optionnelle (SVG, décorative par défaut).
 */
export function KpiCard({
  label,
  value,
  delta,
  deltaSens = "up",
  serie,
  serieLabel,
  icon,
  className,
}: KpiCardProps) {
  const containerStyle: CSSProperties = {
    background: "var(--couleur-surface)",
    border: "1px solid var(--couleur-bordure)",
    borderRadius: "var(--rayon)",
    padding: "1rem 1.1rem",
    color: "var(--couleur-texte)",
    display: "flex",
    flexDirection: "column",
    gap: "0.5rem",
    minWidth: 0,
  };

  const labelRowStyle: CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: "0.5rem",
  };

  const valueRowStyle: CSSProperties = {
    display: "flex",
    alignItems: "baseline",
    gap: "0.5rem",
    flexWrap: "wrap",
  };

  const deltaStyle: CSSProperties = {
    fontSize: "0.85rem",
    fontWeight: 700,
    lineHeight: 1,
    ...DELTA_STYLE[deltaSens],
  };

  return (
    <article className={["cut-br", className].filter(Boolean).join(" ")} style={containerStyle}>
      <div style={labelRowStyle}>
        {icon ? (
          <span aria-hidden="true" style={{ color: "var(--accent-lien)", display: "inline-flex" }}>
            {icon}
          </span>
        ) : null}
        <span className="kpi-display__label">{label}</span>
      </div>

      <div style={valueRowStyle}>
        <span className="kpi-display">{value}</span>
        {delta ? <span style={deltaStyle}>{delta}</span> : null}
      </div>

      {serie && serie.length > 0 ? (
        <div style={{ marginTop: "0.25rem" }}>
          <Sparkline valeurs={serie} ariaLabel={serieLabel} />
        </div>
      ) : null}
    </article>
  );
}
