import type { CSSProperties } from "react";

export type SkeletonProps = {
  /** Nombre de lignes de squelette à afficher. */
  lignes?: number;
  /** Hauteur d'une ligne (ex. "1rem", 24). */
  hauteur?: number | string;
  /** Classe CSS additionnelle. */
  className?: string;
};

function toCssSize(value: number | string): string {
  return typeof value === "number" ? `${value}px` : value;
}

/**
 * Squelette de chargement (shimmer). Server-safe.
 * Décoratif par défaut (`aria-hidden`) ; le conteneur parent porte `aria-busy`.
 */
export function Skeleton({ lignes = 1, hauteur = "1rem", className }: SkeletonProps) {
  const count = Math.max(1, lignes);
  const h = toCssSize(hauteur);
  const baseStyle: CSSProperties = { height: h, width: "100%" };

  if (count === 1) {
    return (
      <div
        className={["skeleton", className].filter(Boolean).join(" ")}
        style={baseStyle}
        aria-hidden="true"
      />
    );
  }

  return (
    <div
      className={className}
      aria-hidden="true"
      style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}
    >
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          className="skeleton"
          style={{
            ...baseStyle,
            width: i === count - 1 ? "60%" : "100%",
          }}
        />
      ))}
    </div>
  );
}
