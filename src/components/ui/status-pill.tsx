import type { HTMLAttributes, ReactNode } from "react";

export type StatutPillVariant =
  | "ok"
  | "confirme"
  | "attente"
  | "warn"
  | "annule"
  | "bad";

export type StatusPillProps = {
  /** Variante visuelle (tokens AA, classes .status-pill--* existantes). */
  variant: StatutPillVariant;
  /** Contenu texte du statut. */
  children: ReactNode;
  /** Classe CSS additionnelle. */
  className?: string;
} & Omit<HTMLAttributes<HTMLSpanElement>, "children" | "className">;

const VARIANT_CLASS: Record<StatutPillVariant, string> = {
  ok: "status-pill--ok",
  confirme: "status-pill--confirme",
  attente: "status-pill--attente",
  warn: "status-pill--warn",
  annule: "status-pill--annule",
  bad: "status-pill--bad",
};

/**
 * Pastille de statut maquette.
 * Réutilise .status-pill / .status-pill--* (tokens ok/warn/bad) + .cut-xs.
 * Sémantique : role="status" pour exposer l'état aux technologies d'assistance.
 */
export function StatusPill({ variant, children, className, ...rest }: StatusPillProps) {
  const classes = ["status-pill", "cut-xs", VARIANT_CLASS[variant], className]
    .filter(Boolean)
    .join(" ");

  return (
    <span className={classes} role="status" {...rest}>
      {children}
    </span>
  );
}
