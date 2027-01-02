import { Skeleton } from "@/components/ui/skeleton";

export default function ChargementLogin() {
  return (
    <main
      aria-busy="true"
      aria-label="Chargement…"
      style={{
        minHeight: "100dvh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "2rem 1rem",
        maxWidth: "none",
        margin: 0,
      }}
    >
      <div style={{ width: "100%", maxWidth: "480px" }}>
        <div style={{ marginBottom: "1.5rem", maxWidth: "16rem" }}>
          <Skeleton hauteur="4rem" />
        </div>
        <div style={{ marginBottom: "0.75rem", maxWidth: "12rem" }}>
          <Skeleton hauteur="2rem" />
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem", marginTop: "1.25rem" }}>
          <Skeleton hauteur="2.75rem" />
          <Skeleton hauteur="2.75rem" />
          <div style={{ maxWidth: "10rem" }}>
            <Skeleton hauteur="2.75rem" />
          </div>
        </div>
      </div>
    </main>
  );
}
