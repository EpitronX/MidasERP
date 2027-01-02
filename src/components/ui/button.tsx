import Link from "next/link";
import type { ButtonHTMLAttributes, CSSProperties, MouseEventHandler, ReactNode } from "react";

export type ButtonVariant = "primary" | "ghost";
export type ButtonSize = "md" | "sm";

export type ButtonProps = {
  /** Variante visuelle : primary (gradient accent-solid AA) ou ghost (verre). */
  variant?: ButtonVariant;
  /** Taille : "sm" compacte, "md" par défaut. */
  size?: ButtonSize;
  /** Contenu du bouton. */
  children: ReactNode;
  /** Classe CSS additionnelle. */
  className?: string;
  /** Destination : rend un lien Next.js au lieu d'un <button>. */
  href?: string;
  /** Désactive l'action. */
  disabled?: boolean;
  /** Indique un traitement en cours (accessibilité). */
  "aria-busy"?: boolean;
  /** Type natif du bouton (ignoré si href est défini). */
  type?: "button" | "submit" | "reset";
  /** Cible du lien (si href). */
  target?: string;
  /** Relation du lien (si href). */
  rel?: string;
  /** Gestionnaire de clic (composant client uniquement côté consommateur). */
  onClick?: MouseEventHandler<HTMLButtonElement | HTMLAnchorElement>;
};

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: "btn-primary",
  ghost: "btn-ghost",
};

/**
 * Contournement tokens-only de la règle globale `button[type="button"]`
 * (convention ERP : type="button" = action danger). Sans ce style inline,
 * le sélecteur global (spécificité 0,1,1) écrase .btn-primary/.btn-ghost (0,1,0).
 * Aucun hex codé en dur — variables CSS uniquement.
 * Limite connue (backlog) : l'inline style neutralise le hover border/background
 * du ghost défini en classe ; le hover transform/filter du primary reste actif.
 */
const VARIANT_STYLE: Record<ButtonVariant, CSSProperties> = {
  primary: {
    background: "var(--accent-solid)",
    color: "var(--accent-ink)",
    border: "none",
  },
  ghost: {
    background: "transparent",
    color: "var(--ink)",
    borderColor: "var(--glass-border)",
    borderStyle: "solid",
    borderWidth: "1px",
  },
};

/**
 * Bouton maquette (Server-safe, sans hook).
 * - primary : gradient accent-solid (AA, texte blanc) + coins coupés.
 * - ghost : fond transparent / verre, bordure token.
 * Réutilise les classes globales .btn-primary / .btn-ghost / .btn-sm / .cut-xs.
 */
export function Button({
  variant = "primary",
  size = "md",
  href,
  disabled = false,
  children,
  className,
  type = "button",
  target,
  rel,
  onClick,
  "aria-busy": ariaBusy,
}: ButtonProps) {
  const classes = [
    VARIANT_CLASS[variant],
    "cut-xs",
    size === "sm" ? "btn-sm" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  if (href) {
    if (disabled) {
      return (
        <a
          className={classes}
          aria-disabled="true"
          aria-busy={ariaBusy}
          tabIndex={-1}
          role="link"
          style={VARIANT_STYLE[variant]}
        >
          {children}
        </a>
      );
    }
    return (
      <Link
        href={href}
        className={classes}
        aria-busy={ariaBusy}
        target={target}
        rel={rel}
        onClick={onClick as MouseEventHandler<HTMLAnchorElement>}
        style={VARIANT_STYLE[variant]}
      >
        {children}
      </Link>
    );
  }

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled}
      aria-busy={ariaBusy}
      onClick={onClick as ButtonHTMLAttributes<HTMLButtonElement>["onClick"]}
      style={VARIANT_STYLE[variant]}
    >
      {children}
    </button>
  );
}



