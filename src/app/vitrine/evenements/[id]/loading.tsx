import { Skeleton } from "@/components/ui/skeleton";

export default function ChargementVitrineEvenement() {
  return (
    <main aria-busy="true" aria-label="Chargement…">
      <div style={{ maxWidth: "8rem", marginBottom: "1rem" }}>
        <Skeleton hauteur="0.9rem" />
      </div>
      <div style={{ maxWidth: "26rem", marginBottom: "0.75rem" }}>
        <Skeleton hauteur="2.2rem" />
      </div>
      <div style={{ maxWidth: "16rem", marginBottom: "2rem" }}>
        <Skeleton hauteur="1rem" />
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: "1rem",
        }}
      >
        <div style={{ padding: "1rem", border: "1px solid var(--couleur-bordure)", borderRadius: "var(--rayon)" }}>
          <Skeleton lignes={4} hauteur="1rem" />
        </div>
        <div style={{ padding: "1rem", border: "1px solid var(--couleur-bordure)", borderRadius: "var(--rayon)" }}>
          <Skeleton lignes={4} hauteur="1rem" />
        </div>
      </div>
    </main>
  );
}
