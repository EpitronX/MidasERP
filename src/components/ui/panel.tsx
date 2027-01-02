import type { CSSProperties, HTMLAttributes, ReactNode } from "react";

export type PanelProps = {
  /** Contenu principal du panneau. */
  children: ReactNode;
  /** Titre affiché dans l'en-tête (optionnel). */
  title?: ReactNode;
  /** Zone d'actions à droite de l'en-tête (optionnel). */
  actions?: ReactNode;
  /** Contenu d'en-tête personnalisé (remplace title/actions si fourni). */
  header?: ReactNode;
  /** Variante verre (glassmorphism sobre, tokens glass-* via classe .glass). */
  glass?: boolean;
  /** Applique le coin coupé maquette (.cut). */
  cut?: boolean;
  /** Classe CSS additionnelle. */
  className?: string;
} & Omit<HTMLAttributes<HTMLElement>, "children" | "className" | "title">;

/**
 * Panneau / carte maquette (Server Component).
 * Surface tokenisée (fond, bordure, ligne) ; option verre (.glass) et/ou coin coupé (.cut).
 * Structure : en-tête (titre + actions) + corps.
 */
export function Panel({
  children,
  title,
  actions,
  header,
  glass = false,
  cut = false,
  className,
  style,
  ...rest
}: PanelProps) {
  const classes = [glass ? "glass" : "", cut ? "cut" : "", className]
    .filter(Boolean)
    .join(" ");

  const showHeader = header !== undefined || title !== undefined || actions !== undefined;

  // Tokens uniquement (pas de hex). En mode verre, .glass fournit fond/bordure/ombre.
  const baseStyle: CSSProperties = {
    background: glass ? undefined : "var(--couleur-surface)",
    border: glass ? undefined : "1px solid var(--couleur-bordure)",
    color: "var(--couleur-texte)",
    borderRadius: cut ? undefined : "var(--rayon)",
    padding: "1rem 1.1rem",
  };

  const headerStyle: CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "0.75rem",
    marginBottom: "0.75rem",
    paddingBottom: "0.75rem",
    borderBottom: "1px solid var(--couleur-bordure)",
  };

  const titleStyle: CSSProperties = {
    margin: 0,
    fontSize: "1rem",
    fontWeight: 700,
    color: "var(--couleur-texte)",
  };

  const actionsStyle: CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: "0.5rem",
    flexWrap: "wrap",
  };

  return (
    <section className={classes || undefined} style={{ ...baseStyle, ...style }} {...rest}>
      {showHeader ? (
        <div style={headerStyle}>
          {header !== undefined ? (
            header
          ) : (
            <>
              {title !== undefined ? <h2 style={titleStyle}>{title}</h2> : <span />}
              {actions !== undefined ? <div style={actionsStyle}>{actions}</div> : null}
            </>
          )}
        </div>
      ) : null}
      <div>{children}</div>
    </section>
  );
}

