import { Skeleton } from "@/components/ui/skeleton";

export default function ChargementWidget() {
  return (
    <div
      className="widget cut"
      aria-busy="true"
      aria-label="Chargement…"
    >
      <div className="widget__brand" aria-label="MIDAS">
        <span className="widget__monogramme cut-xs" aria-hidden="true">
          M
        </span>
        <div>
          <p className="widget__brand-texte">Programmation</p>
          <p className="widget__brand-nom">MIDAS</p>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", marginTop: "0.5rem" }}>
        <Skeleton hauteur="0.9rem" />
        <Skeleton lignes={3} hauteur="1.5rem" />
      </div>
    </div>
  );
}
