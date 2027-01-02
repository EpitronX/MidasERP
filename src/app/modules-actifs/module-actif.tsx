"use client";

import { useState } from "react";
import type { ModuleSouscrit } from "@/lib/modules-client";

// Messages déjà lisibles pour un utilisateur non technique, tels que
// renvoyés par le registre central ou la sandbox d'exécution (voir
// src/lib/modules-sandbox.ts et /api/store/modules/[slug]/executer) :
// affichés tels quels plutôt que remplacés par un message générique.
const RAISONS_CONNUES: Record<string, string> = {
  non_configure:
    "Le store de modules n'est pas disponible pour votre structure.",
  registre_injoignable:
    "Le store de modules est momentanément indisponible. Réessayez dans quelques instants.",
  erreur_inconnue:
    "Une erreur inattendue est survenue. Réessayez dans quelques instants.",
  url_non_https:
    "Le registre central doit être joignable en HTTPS (REGISTRE_URL invalide).",
};

function messageErreur(brut: string): string {
  return RAISONS_CONNUES[brut] ?? `Ce module n'a pas pu être lancé : ${brut}`;
}

export default function ModuleActif({
  module: module_,
}: {
  module: ModuleSouscrit;
}) {
  const [fonctionExportee, setFonctionExportee] = useState("executer");
  const [donnee, setDonnee] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [sortie, setSortie] = useState<string | null>(null);

  async function lancer(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);
    setSortie(null);

    let entree: unknown;
    if (donnee.trim()) {
      try {
        entree = JSON.parse(donnee);
      } catch {
        setErreur(
          "La donnée saisie n'est pas reconnue (format attendu : JSON).",
        );
        return;
      }
    }

    setEnCours(true);
    try {
      const reponse = await fetch(
        `/api/modules-actifs/${module_.slug}/executer`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fonctionExportee, entree }),
        },
      );
      const corps = await reponse.json().catch(() => null);

      if (!reponse.ok) {
        setErreur(messageErreur(corps?.error ?? "erreur_inconnue"));
        return;
      }

      setSortie(JSON.stringify(corps.sortie, null, 2));
    } catch {
      setErreur(messageErreur("registre_injoignable"));
    } finally {
      setEnCours(false);
    }
  }

  return (
    <article
      style={{
        border: "1px solid var(--couleur-bordure)",
        borderRadius: "var(--rayon)",
        padding: "1rem",
        background: "var(--couleur-surface)",
      }}
    >
      <h2 style={{ marginTop: 0 }}>{module_.nom}</h2>
      <p>{module_.description}</p>
      {module_.categorie && <p>Catégorie : {module_.categorie}</p>}

      <form onSubmit={lancer}>
        <details>
          <summary>Options avancées</summary>
          <label>
            Action à lancer
            <input
              type="text"
              value={fonctionExportee}
              onChange={(e) => setFonctionExportee(e.target.value)}
              maxLength={200}
              required
            />
          </label>
          <label>
            Donnée à transmettre (facultatif)
            <textarea
              value={donnee}
              onChange={(e) => setDonnee(e.target.value)}
              rows={3}
            />
          </label>
        </details>
        <button type="submit" className="btn-primary btn-sm cut-xs" disabled={enCours}>
          {enCours ? "Lancement…" : "Lancer ce module"}
        </button>
      </form>

      {erreur && <p role="alert">{erreur}</p>}
      {sortie && (
        <div>
          <p>Résultat :</p>
          <pre style={{ overflowX: "auto" }}>{sortie}</pre>
        </div>
      )}
    </article>
  );
}
