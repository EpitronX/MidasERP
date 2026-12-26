// Visibilité pour MIDAS ERP sur les pages publiques (vitrine) des clients
// qui ne l'ont pas masqué. Masquable via MASQUER_BADGE_MIDASERP (réservé
// aux paliers Pro/Custom, décidé pour l'acquisition : le palier gratuit
// garde toujours ce bandeau).
export default function BadgeMidasErp() {
  if (process.env.MASQUER_BADGE_MIDASERP === "true") {
    return null;
  }

  return (
    <p style={{ fontSize: "0.8rem", opacity: 0.6, marginTop: "2rem" }}>
      Fait avec{" "}
      <a href="https://midaserp.com" rel="noopener">
        MIDAS ERP
      </a>
      .
    </p>
  );
}
