"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  LIBELLES_ETAT_DIFFUSION,
  type AvancementDiffusion,
} from "@/lib/diffusion-calcul";

interface LigneDiffusionApi {
  id: string;
  plateforme: string;
  obligatoire: boolean;
  statut: "a_faire" | "fait";
  url: string | null;
  dateFaite: string | null;
}

// Fiche de diffusion d'un événement : une ligne par plateforme, cochable.
// Section 4 de la fiche technique ("clic sur le badge = ouvre la fiche de
// diffusion") : c'est ce composant que l'écran Événements ouvre.
export default function DiffusionChecklist({
  evenementId,
  communicationForcee,
}: {
  evenementId: string;
  communicationForcee: boolean;
}) {
  const router = useRouter();
  const [lignes, setLignes] = useState<LigneDiffusionApi[] | null>(null);
  const [avancement, setAvancement] = useState<AvancementDiffusion | null>(
    null,
  );

  async function charger() {
    const reponse = await fetch(`/api/evenements/${evenementId}/diffusion`);
    if (!reponse.ok) return;
    const donnees = await reponse.json();
    setLignes(donnees.lignes);
    setAvancement(donnees.avancement);
  }

  useEffect(() => {
    charger();
  }, [evenementId]);

  async function basculer(ligne: LigneDiffusionApi) {
    const statut = ligne.statut === "fait" ? "a_faire" : "fait";
    await fetch(`/api/diffusion/${ligne.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ statut, url: ligne.url ?? "" }),
    });
    await charger();
    router.refresh();
  }

  async function changerUrl(ligne: LigneDiffusionApi, url: string) {
    await fetch(`/api/diffusion/${ligne.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ statut: ligne.statut, url }),
    });
    setLignes((precedent) =>
      precedent?.map((l) => (l.id === ligne.id ? { ...l, url } : l)) ?? null,
    );
  }

  if (!lignes || !avancement) {
    return <p>Chargement de la diffusion...</p>;
  }

  return (
    <section>
      <h2>Diffusion</h2>
      <p>
        <strong>
          {communicationForcee ? "N/A (forcée)" : LIBELLES_ETAT_DIFFUSION[avancement.etat]}
        </strong>
        {" — "}
        {avancement.avancement} ({avancement.pourcentage}%), {avancement.restantes}{" "}
        plateforme(s) restante(s). Échéance : {avancement.echeance}
        {avancement.jRestants >= 0
          ? ` (J-${avancement.jRestants})`
          : ` (dépassée de ${-avancement.jRestants} jour(s))`}
        .
      </p>
      <table>
        <thead>
          <tr>
            <th>Plateforme</th>
            <th>Obligatoire</th>
            <th>Fait</th>
            <th>URL</th>
          </tr>
        </thead>
        <tbody>
          {lignes.map((ligne) => (
            <tr key={ligne.id}>
              <td>{ligne.plateforme}</td>
              <td>{ligne.obligatoire ? "Oui" : "Non"}</td>
              <td>
                <input
                  type="checkbox"
                  checked={ligne.statut === "fait"}
                  onChange={() => basculer(ligne)}
                />
              </td>
              <td>
                <input
                  type="url"
                  value={ligne.url ?? ""}
                  placeholder="https://..."
                  onChange={(e) => changerUrl(ligne, e.target.value)}
                  onBlur={(e) => changerUrl(ligne, e.target.value)}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
