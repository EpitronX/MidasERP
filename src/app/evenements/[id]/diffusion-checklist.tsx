"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
  const [erreur, setErreur] = useState<string | null>(null);
  const urlsEnregistrees = useRef<Record<string, string>>({});

  const charger = useCallback(async () => {
    setErreur(null);
    try {
      const reponse = await fetch(`/api/evenements/${evenementId}/diffusion`);
      if (!reponse.ok) {
        setErreur("Impossible de charger la diffusion.");
        return;
      }
      const donnees = await reponse.json();
      urlsEnregistrees.current = Object.fromEntries(
        donnees.lignes.map((l: LigneDiffusionApi) => [l.id, l.url ?? ""]),
      );
      setLignes(donnees.lignes);
      setAvancement(donnees.avancement);
    } catch {
      setErreur("Impossible de charger la diffusion.");
    }
  }, [evenementId]);

  useEffect(() => {
    charger();
  }, [charger]);

  async function patcher(
    ligne: LigneDiffusionApi,
    corps: { statut: "a_faire" | "fait"; url: string },
  ): Promise<boolean> {
    try {
      const reponse = await fetch(`/api/diffusion/${ligne.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(corps),
      });
      if (!reponse.ok) {
        setErreur("Impossible d'enregistrer la modification de diffusion.");
        return false;
      }
      setErreur(null);
      return true;
    } catch {
      setErreur("Impossible d'enregistrer la modification de diffusion.");
      return false;
    }
  }

  async function basculer(ligne: LigneDiffusionApi) {
    const statut = ligne.statut === "fait" ? "a_faire" : "fait";
    const ok = await patcher(ligne, { statut, url: ligne.url ?? "" });
    if (!ok) return;
    await charger();
    router.refresh();
  }

  function modifierUrl(ligne: LigneDiffusionApi, url: string) {
    setLignes(
      (precedent) =>
        precedent?.map((l) => (l.id === ligne.id ? { ...l, url } : l)) ?? null,
    );
  }

  async function enregistrerUrl(ligne: LigneDiffusionApi, url: string) {
    const precedente = urlsEnregistrees.current[ligne.id] ?? "";
    if (url === precedente) return;
    const ok = await patcher(ligne, { statut: ligne.statut, url });
    if (ok) {
      urlsEnregistrees.current[ligne.id] = url;
      return;
    }
    modifierUrl(ligne, precedente);
  }

  if (erreur && (!lignes || !avancement)) {
    return (
      <section>
        <h2>Diffusion</h2>
        <p role="alert">{erreur}</p>
        <button type="button" onClick={() => charger()}>
          Réessayer
        </button>
      </section>
    );
  }

  if (!lignes || !avancement) {
    return <p>Chargement de la diffusion...</p>;
  }

  return (
    <section>
      <h2>Diffusion</h2>
      {erreur && <p role="alert">{erreur}</p>}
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
          {lignes.length === 0 ? (
            <tr>
              <td colSpan={4}>Aucune plateforme de diffusion configurée.</td>
            </tr>
          ) : (
            lignes.map((ligne) => (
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
                    onChange={(e) => modifierUrl(ligne, e.target.value)}
                    onBlur={(e) => enregistrerUrl(ligne, e.target.value)}
                  />
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </section>
  );
}
