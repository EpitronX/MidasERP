"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Panel, StatusPill } from "@/components/ui";

type Plateforme = {
  id: string;
  nom: string;
  obligatoire: boolean;
  ordre: number;
  actif: boolean;
};

type FormulairePlateforme = {
  nom: string;
  obligatoire: boolean;
  ordre: string;
  actif: boolean;
};

const FORMULAIRE_VIDE: FormulairePlateforme = {
  nom: "",
  obligatoire: true,
  ordre: "0",
  actif: true,
};

export default function GestionPlateformes({
  plateformes,
  peutEcrire,
  peutSupprimer,
}: {
  plateformes: Plateforme[];
  peutEcrire: boolean;
  peutSupprimer: boolean;
}) {
  const router = useRouter();
  const [formulaire, setFormulaire] =
    useState<FormulairePlateforme>(FORMULAIRE_VIDE);
  const [idEdition, setIdEdition] = useState<string | null>(null);
  const [afficherFormulaire, setAfficherFormulaire] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [actionEnCoursId, setActionEnCoursId] = useState<string | null>(null);

  function reinitialiser() {
    setFormulaire(FORMULAIRE_VIDE);
    setIdEdition(null);
    setAfficherFormulaire(false);
    setErreur(null);
  }

  function ouvrirCreation() {
    setFormulaire(FORMULAIRE_VIDE);
    setIdEdition(null);
    setAfficherFormulaire(true);
    setErreur(null);
  }

  function ouvrirEdition(plateforme: Plateforme) {
    setFormulaire({
      nom: plateforme.nom,
      obligatoire: plateforme.obligatoire,
      ordre: String(plateforme.ordre),
      actif: plateforme.actif,
    });
    setIdEdition(plateforme.id);
    setAfficherFormulaire(true);
    setErreur(null);
  }

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    if (enCours) return;
    setErreur(null);

    const ordre = Number.parseInt(formulaire.ordre, 10);
    if (Number.isNaN(ordre)) {
      setErreur("L'ordre doit être un nombre entier.");
      return;
    }

    const payload = {
      nom: formulaire.nom.trim(),
      obligatoire: formulaire.obligatoire,
      ordre,
      actif: formulaire.actif,
    };

    setEnCours(true);
    try {
      const url = idEdition
        ? `/api/diffusion-plateformes/${idEdition}`
        : "/api/diffusion-plateformes";
      const method = idEdition ? "PATCH" : "POST";
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const corps = await response.json().catch(() => null);
        setErreur(
          corps?.error ?? "Impossible d'enregistrer la plateforme.",
        );
        return;
      }

      reinitialiser();
      router.refresh();
    } finally {
      setEnCours(false);
    }
  }

  async function basculerActif(plateforme: Plateforme) {
    if (actionEnCoursId) return;
    setErreur(null);
    setActionEnCoursId(plateforme.id);
    try {
      const response = await fetch(
        `/api/diffusion-plateformes/${plateforme.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ actif: !plateforme.actif }),
        },
      );

      if (!response.ok) {
        const corps = await response.json().catch(() => null);
        setErreur(
          corps?.error ??
            "Impossible de modifier le statut de la plateforme.",
        );
        return;
      }

      router.refresh();
    } finally {
      setActionEnCoursId(null);
    }
  }

  async function supprimer(plateforme: Plateforme) {
    if (actionEnCoursId) return;
    const confirmation = window.confirm(
      `Supprimer la plateforme « ${plateforme.nom} » ? Cette action est irréversible.`,
    );
    if (!confirmation) return;

    setErreur(null);
    setActionEnCoursId(plateforme.id);
    try {
      const response = await fetch(
        `/api/diffusion-plateformes/${plateforme.id}`,
        { method: "DELETE" },
      );

      if (response.status === 409) {
        const corps = await response.json().catch(() => null);
        setErreur(
          corps?.error ??
            "Suppression impossible : des données y sont encore rattachées.",
        );
        return;
      }

      if (!response.ok) {
        const corps = await response.json().catch(() => null);
        setErreur(corps?.error ?? "Impossible de supprimer la plateforme.");
        return;
      }

      if (idEdition === plateforme.id) {
        reinitialiser();
      }
      router.refresh();
    } finally {
      setActionEnCoursId(null);
    }
  }

  return (
    <Panel
      cut
      title="Plateformes"
      actions={
        peutEcrire && !afficherFormulaire ? (
          <button type="button" className="btn-ghost btn-sm cut-xs" onClick={ouvrirCreation}>
            Ajouter une plateforme
          </button>
        ) : undefined
      }
    >
      {peutEcrire && afficherFormulaire && (
        <form onSubmit={soumettre} aria-label="Formulaire plateforme de diffusion">
          <h3>
            {idEdition ? "Modifier la plateforme" : "Ajouter une plateforme"}
          </h3>

          <label>
            Nom
            <input
              name="nom"
              value={formulaire.nom}
              onChange={(e) =>
                setFormulaire((f) => ({ ...f, nom: e.target.value }))
              }
              required
              maxLength={100}
            />
          </label>

          <label>
            Ordre d&apos;affichage
            <input
              name="ordre"
              type="number"
              step={1}
              value={formulaire.ordre}
              onChange={(e) =>
                setFormulaire((f) => ({ ...f, ordre: e.target.value }))
              }
            />
          </label>

          <label>
            <input
              name="obligatoire"
              type="checkbox"
              checked={formulaire.obligatoire}
              onChange={(e) =>
                setFormulaire((f) => ({ ...f, obligatoire: e.target.checked }))
              }
            />
            Obligatoire par défaut pour les nouveaux événements
          </label>

          <label>
            <input
              name="actif"
              type="checkbox"
              checked={formulaire.actif}
              onChange={(e) =>
                setFormulaire((f) => ({ ...f, actif: e.target.checked }))
              }
            />
            Plateforme active
          </label>

          {erreur && <p role="alert">{erreur}</p>}

          <div>
            <button type="submit" className="btn-primary btn-sm cut-xs" disabled={enCours}>
              {enCours
                ? "Enregistrement…"
                : idEdition
                  ? "Enregistrer les modifications"
                  : "Créer la plateforme"}
            </button>{" "}
            <button type="button" className="btn-ghost btn-sm cut-xs" onClick={reinitialiser} disabled={enCours}>
              Annuler
            </button>
          </div>
        </form>
      )}

      {!afficherFormulaire && erreur && <p role="alert">{erreur}</p>}

      {plateformes.length === 0 ? (
        <p>Aucune plateforme de diffusion configurée pour le moment.</p>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead>
              <tr>
                <th>Nom</th>
                <th>Obligatoire</th>
                <th>Ordre</th>
                <th>Statut</th>
                {(peutEcrire || peutSupprimer) && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {plateformes.map((plateforme) => {
                const actionEnCours = actionEnCoursId === plateforme.id;
                return (
                  <tr key={plateforme.id}>
                    <td>{plateforme.nom}</td>
                    <td>
                      <StatusPill variant={plateforme.obligatoire ? "warn" : "annule"}>
                        {plateforme.obligatoire ? "Oui" : "Non"}
                      </StatusPill>
                    </td>
                    <td>{plateforme.ordre}</td>
                    <td>
                      <StatusPill variant={plateforme.actif ? "ok" : "bad"}>
                        {plateforme.actif ? "Active" : "Inactive"}
                      </StatusPill>
                    </td>
                    {(peutEcrire || peutSupprimer) && (
                      <td>
                        {peutEcrire && (
                          <>
                            <button
                              type="button"
                              className="btn-ghost btn-sm cut-xs"
                              onClick={() => ouvrirEdition(plateforme)}
                              disabled={enCours}
                            >
                              Modifier
                            </button>{" "}
                            <button
                              type="button"
                              className="btn-ghost btn-sm cut-xs"
                              onClick={() => void basculerActif(plateforme)}
                              disabled={actionEnCours}
                            >
                              {actionEnCours
                                ? "…"
                                : plateforme.actif
                                  ? "Désactiver"
                                  : "Activer"}
                            </button>{" "}
                          </>
                        )}
                        {peutSupprimer && (
                          <button
                            type="button"
                            className="btn-ghost btn-sm cut-xs"
                            onClick={() => void supprimer(plateforme)}
                            disabled={actionEnCours}
                          >
                            {actionEnCours ? "…" : "Supprimer"}
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
