export default function UtilisateursLoading() {
  return (
    <main aria-busy="true" aria-label="Chargement de la liste des utilisateurs">
      <p>Chargement…</p>
      <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "16px" }}>
        <div style={{ height: "24px", background: "#e5e7eb", borderRadius: "4px", width: "60%" }} />
        <div style={{ height: "16px", background: "#e5e7eb", borderRadius: "4px", width: "40%" }} />
        <div style={{ height: "16px", background: "#e5e7eb", borderRadius: "4px", width: "35%" }} />
        <div style={{ height: "16px", background: "#e5e7eb", borderRadius: "4px", width: "50%" }} />
      </div>
    </main>
  );
}
