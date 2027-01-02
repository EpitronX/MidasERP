import { Skeleton } from "@/components/ui/skeleton";

export default function ChargementVitrine() {
  return (
    <main aria-busy="true" aria-label="Chargement…">
      <div style={{ maxWidth: "8rem", marginBottom: "1rem" }}>
        <Skeleton hauteur="0.9rem" />
      </div>
      <div style={{ maxWidth: "28rem", marginBottom: "0.75rem" }}>
        <Skeleton hauteur="2.6rem" />
      </div>
      <div style={{ maxWidth: "36rem", marginBottom: "2rem" }}>
        <Skeleton lignes={2} hauteur="1rem" />
      </div>
      <div style={{ marginBottom: "1rem", maxWidth: "12rem" }}>
        <Skeleton hauteur="1.4rem" />
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
          gap: "1rem",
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
            <Skeleton hauteur="1.1rem" />
            <div style={{ marginTop: "0.75rem" }}>
              <Skeleton lignes={2} hauteur="0.95rem" />
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
