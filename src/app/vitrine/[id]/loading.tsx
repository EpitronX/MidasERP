import { Skeleton } from "@/components/ui/skeleton";

export default function ChargementVitrinePage() {
  return (
    <main aria-busy="true" aria-label="Chargement…">
      <div style={{ maxWidth: "8rem", marginBottom: "1rem" }}>
        <Skeleton hauteur="0.9rem" />
      </div>
      <div style={{ maxWidth: "28rem", marginBottom: "0.75rem" }}>
        <Skeleton hauteur="2.2rem" />
      </div>
      <div style={{ maxWidth: "14rem", marginBottom: "2rem" }}>
        <Skeleton hauteur="0.95rem" />
      </div>
      <div style={{ maxWidth: "48rem", display: "flex", flexDirection: "column", gap: "1rem" }}>
        <Skeleton lignes={3} hauteur="1rem" />
        <Skeleton lignes={3} hauteur="1rem" />
      </div>
    </main>
  );
}
