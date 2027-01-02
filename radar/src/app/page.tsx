import Link from "next/link";
import { listerEvenementsPublics } from "@/lib/repo";
import CarteEvenements from "./carte-evenements";

export const dynamic = "force-dynamic";

export default async function PageAccueil() {
  const evenements = await listerEvenementsPublics({});
  const aVenir = evenements
    .filter((e) => e.date >= new Date().toISOString().slice(0, 10))
    .sort((a, b) => a.date.localeCompare(b.date));

  return (
    <main style={{ maxWidth: 1100, margin: "0 auto", padding: "1.5rem" }}>
      <header style={{ marginBottom: "1.5rem" }}>
        <h1 style={{ fontSize: "1.6rem", marginBottom: "0.25rem" }}>Radar des plateaux</h1>
        <p style={{ color: "#555" }}>
          Les dates de comedy clubs et plateaux d&apos;Alsace, de Lorraine et alentours. Lecture
          publique, sans compte. Ce service ne publie aucune donnée personnelle ni financière.
        </p>
        <Link
          href="/evenements/nouveau"
          style={{
            display: "inline-block",
            marginTop: "0.5rem",
            padding: "0.5rem 1rem",
            background: "#1a1a1a",
            color: "white",
            borderRadius: 6,
            textDecoration: "none",
          }}
        >
          Ajouter une date (30 secondes)
        </Link>
      </header>

      <CarteEvenements
        evenements={aVenir.map((e) => ({
          id: e.id,
          titre: e.titre,
          date: e.date,
          heure: e.heure,
          structureNom: e.structureNom,
          lieuNom: e.lieuNom,
          ville: e.ville,
          latitude: e.latitude,
          longitude: e.longitude,
          statut: e.statut,
          lienBilletterie: e.lienBilletterie,
        }))}
      />

      <section style={{ marginTop: "2rem" }}>
        <h2 style={{ fontSize: "1.1rem" }}>Liste des dates à venir</h2>
        {aVenir.length === 0 && <p>Aucune date pour le moment.</p>}
        <ul style={{ listStyle: "none", padding: 0 }}>
          {aVenir.map((e) => (
            <li
              key={e.id}
              style={{ borderBottom: "1px solid #eee", padding: "0.75rem 0", display: "flex", gap: "1rem" }}
            >
              <span style={{ fontWeight: 600, minWidth: 110 }}>{formaterDate(e.date)}</span>
              <span style={{ flex: 1 }}>
                {e.titre}
                {e.structureNom && <span style={{ color: "#666" }}> — {e.structureNom}</span>}
                {e.lieuNom && (
                  <span style={{ color: "#888" }}>
                    {" "}
                    · {e.lieuNom}
                    {e.ville ? `, ${e.ville}` : ""}
                  </span>
                )}
              </span>
              <span style={{ fontSize: "0.85rem", color: statutCouleur(e.statut) }}>
                {libelleStatut(e.statut)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <footer style={{ marginTop: "2rem", fontSize: "0.85rem", color: "#888" }}>
        <a href="/api/ics">Flux ICS public</a> pour vous abonner depuis votre agenda.
      </footer>
    </main>
  );
}

function formaterDate(date: string): string {
  return new Date(date + "T00:00:00").toLocaleDateString("fr-FR", {
    weekday: "short",
    day: "2-digit",
    month: "short",
  });
}

function libelleStatut(statut: string): string {
  if (statut === "confirme") return "Confirmé";
  if (statut === "provisoire") return "Provisoire";
  return "À confirmer";
}

function statutCouleur(statut: string): string {
  if (statut === "confirme") return "#1a7f37";
  if (statut === "provisoire") return "#9a6700";
  return "#888";
}
