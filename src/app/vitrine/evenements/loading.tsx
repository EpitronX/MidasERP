import { Skeleton } from "@/components/ui/skeleton";

export default function ChargementVitrineEvenements() {
  return (
    <main aria-busy="true" aria-label="Chargement…">
      <div style={{ maxWidth: "8rem", marginBottom: "1rem" }}>
        <Skeleton hauteur="0.9rem" />
      </div>
      <div style={{ maxWidth: "24rem", marginBottom: "0.75rem" }}>
        <Skeleton hauteur="2.2rem" />
      </div>
      <div style={{ maxWidth: "34rem", marginBottom: "2rem" }}>
        <Skeleton lignes={2} hauteur="1rem" />
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            style={{
              padding: "1rem",
              border: "1px solid var(--couleur-bordure)",
              borderRadius: "var(--rayon)",
            }}
          >
            <div style={{ maxWidth: "18rem", marginBottom: "0.5rem" }}>
              <Skeleton hauteur="1.1rem" />
            </div>
            <Skeleton lignes={2} hauteur="0.9rem" />
          </div>
        ))}
      </div>
    </main>
  );
}
