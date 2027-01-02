import { Skeleton } from "@/components/ui/skeleton";

export default function ChargementRepondre() {
  return (
    <main aria-busy="true" aria-label="Chargement…">
      <div style={{ maxWidth: "24rem", marginBottom: "0.75rem" }}>
        <Skeleton hauteur="2rem" />
      </div>
      <div style={{ maxWidth: "36rem", marginBottom: "2rem" }}>
        <Skeleton lignes={2} hauteur="1rem" />
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem", maxWidth: "36rem" }}>
        {[0, 1, 2].map((i) => (
          <div key={i}>
            <div style={{ maxWidth: "18rem", marginBottom: "0.5rem" }}>
              <Skeleton hauteur="0.9rem" />
            </div>
            <Skeleton hauteur="2.75rem" />
          </div>
        ))}
        <div style={{ maxWidth: "10rem", marginTop: "0.5rem" }}>
          <Skeleton hauteur="2.75rem" />
        </div>
      </div>
    </main>
  );
}
