import { Skeleton } from "@/components/ui/skeleton";

export default function ChargementPilotage() {
  return (
    <main aria-busy="true" aria-label="Chargement…">
      <div style={{ maxWidth: "18rem", marginBottom: "1rem" }}>
        <Skeleton hauteur="2rem" />
      </div>
      <div style={{ maxWidth: "32rem", marginBottom: "2rem" }}>
        <Skeleton lignes={2} hauteur="1rem" />
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: "1rem",
          marginBottom: "2rem",
        }}
      >
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            style={{
              padding: "1rem",
              border: "1px solid var(--couleur-bordure)",
              borderRadius: "var(--rayon)",
            }}
          >
            <Skeleton hauteur="0.8rem" />
            <div style={{ marginTop: "0.75rem", maxWidth: "7rem" }}>
              <Skeleton hauteur="1.8rem" />
            </div>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", maxWidth: "52rem" }}>
        <Skeleton hauteur="12rem" />
        <Skeleton hauteur="12rem" />
      </div>
    </main>
  );
}
