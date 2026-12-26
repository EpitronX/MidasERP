"use client";

import { useEffect, useState } from "react";

type Module = {
  id: string;
  nom: string;
  slug: string;
  statut: string;
  prixMensuelCentimes: number | null;
  auteurNom: string | null;
  auteurEmail: string | null;
};

type Signalement = {
  id: string;
  moduleId: string;
  moduleNom: string;
  motif: string;
  description: string | null;
  emailSignalant: string | null;
  statut: string;
};

export default function ModerationModules() {
  const [modules, setModules] = useState<Module[]>([]);
  const [signalements, setSignalements] = useState<Signalement[]>([]);
  const [erreur, setErreur] = useState<string | null>(null);

  async function recharger() {
    const [resModules, resSignalements] = await Promise.all([
      fetch("/api/modules"),
      fetch("/api/modules/signalements"),
    ]);
    if (resModules.ok) setModules(await resModules.json());
    if (resSignalements.ok) setSignalements(await resSignalements.json());
  }

  useEffect(() => {
    recharger();
  }, []);

  async function revuer(id: string, statut: "approuve" | "rejete") {
    setErreur(null);
    const response = await fetch(`/api/modules/${id}/revue`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ statut }),
    });
    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Action impossible.");
      return;
    }
    recharger();
  }

  async function suspendre(id: string) {
    setErreur(null);
    const response = await fetch(`/api/modules/${id}/suspendre`, { method: "POST" });
    if (!response.ok) {
      setErreur("Action impossible.");
      return;
    }
    recharger();
  }

  async function traiterSignalement(id: string, statut: "en_cours" | "resolu" | "rejete") {
    setErreur(null);
    const response = await fetch(`/api/modules/signalements/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ statut }),
    });
    if (!response.ok) {
      setErreur("Action impossible.");
      return;
    }
    recharger();
  }

  return (
    <>
      {erreur && <p role="alert">{erreur}</p>}

      <section>
        <h2>Modules</h2>
        <table>
          <thead>
            <tr>
              <th>Nom</th>
              <th>Auteur</th>
              <th>Statut</th>
              <th>Prix</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {modules.map((module_) => (
              <tr key={module_.id}>
                <td>{module_.nom}</td>
                <td>{module_.auteurNom ?? "Éditeur MIDAS ERP"}</td>
                <td>{module_.statut}</td>
                <td>
                  {module_.prixMensuelCentimes
                    ? `${(module_.prixMensuelCentimes / 100).toFixed(2)} €/mois`
                    : "Gratuit"}
                </td>
                <td>
                  {module_.statut === "soumis" && (
                    <>
                      <button onClick={() => revuer(module_.id, "approuve")}>Approuver</button>
                      <button onClick={() => revuer(module_.id, "rejete")}>Rejeter</button>
                    </>
                  )}
                  {(module_.statut === "approuve" || module_.statut === "suspendu") && (
                    <button onClick={() => suspendre(module_.id)}>
                      {module_.statut === "suspendu" ? "Réactiver" : "Suspendre"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h2>Signalements</h2>
        <table>
          <thead>
            <tr>
              <th>Module</th>
              <th>Motif</th>
              <th>Statut</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {signalements.map((signalement) => (
              <tr key={signalement.id}>
                <td>{signalement.moduleNom}</td>
                <td>{signalement.motif}</td>
                <td>{signalement.statut}</td>
                <td>
                  {signalement.statut === "ouvert" && (
                    <>
                      <button onClick={() => traiterSignalement(signalement.id, "en_cours")}>
                        Prendre en charge
                      </button>
                      <button onClick={() => traiterSignalement(signalement.id, "rejete")}>
                        Rejeter
                      </button>
                    </>
                  )}
                  {signalement.statut === "en_cours" && (
                    <button onClick={() => traiterSignalement(signalement.id, "resolu")}>
                      Marquer résolu
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
