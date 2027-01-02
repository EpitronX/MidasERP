import { Skeleton } from "@/components/ui/skeleton";

export default function ChargementAccueil() {
  return (
    <main aria-busy="true" aria-label="Chargement…">
      <div style={{ maxWidth: "10rem", marginBottom: "0.75rem" }}>
        <Skeleton hauteur="0.85rem" />
      </div>
      <div style={{ maxWidth: "22rem", marginBottom: "1rem" }}>
        <Skeleton hauteur="2.4rem" />
      </div>
      <div style={{ maxWidth: "34rem", marginBottom: "2rem" }}>
        <Skeleton lignes={2} hauteur="1rem" />
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: "1rem",
          marginBottom: "1.5rem",
        }}
      >
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            style={{
              padding: "1rem",
              border: "1px solid var(--couleur-bordure)",
              borderRadius: "var(--rayon)",
            }}
          >
            <Skeleton hauteur="0.8rem" />
            <div style={{ marginTop: "0.75rem", maxWidth: "8rem" }}>
              <Skeleton hauteur="2rem" />
            </div>
          </div>
        ))}
      </div>
      <div style={{ maxWidth: "48rem" }}>
        <Skeleton lignes={3} hauteur="1rem" />
      </div>
    </main>
  );
}
