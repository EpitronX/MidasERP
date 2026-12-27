"use client";

import { useEffect, useState } from "react";

type Definition = {
  id: string;
  cle: string;
  libelle: string;
  type: "texte" | "nombre" | "date" | "booleen" | "liste";
  options: string[] | null;
  obligatoire: boolean;
};

// Rendu générique des champs personnalisés (D3) : récupère les
// définitions actives de l'entité, puis affiche un champ par définition.
// Les valeurs sont tenues par le formulaire appelant (prop `valeurs` /
// `onChange`), pour qu'elles partent avec le reste du corps à
// l'enregistrement.
export default function ChampsPersonnalisesEdition({
  entite,
  valeurs,
  onChange,
}: {
  entite: "contact" | "adherent" | "evenement";
  valeurs: Record<string, unknown>;
  onChange: (valeurs: Record<string, unknown>) => void;
}) {
  const [definitions, setDefinitions] = useState<Definition[] | null>(null);

  useEffect(() => {
    let annule = false;
    fetch(`/api/champs-personnalises?entite=${entite}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((liste) => {
        if (!annule) setDefinitions(liste);
      })
      .catch(() => {
        if (!annule) setDefinitions([]);
      });
    return () => {
      annule = true;
    };
  }, [entite]);

  if (!definitions || definitions.length === 0) return null;

  function majChamp(cle: string, valeur: unknown) {
    onChange({ ...valeurs, [cle]: valeur });
  }

  return (
    <fieldset>
      <legend>Champs personnalisés</legend>
      {definitions.map((definition) => {
        const valeur = valeurs[definition.cle];
        if (definition.type === "booleen") {
          return (
            <label key={definition.id}>
              <input
                type="checkbox"
                checked={Boolean(valeur)}
                onChange={(e) => majChamp(definition.cle, e.target.checked)}
              />
              {definition.libelle}
            </label>
          );
        }
        if (definition.type === "liste") {
          return (
            <label key={definition.id}>
              {definition.libelle}
              <select
                value={(valeur as string) ?? ""}
                required={definition.obligatoire}
                onChange={(e) => majChamp(definition.cle, e.target.value)}
              >
                <option value="">—</option>
                {(definition.options ?? []).map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
          );
        }
        return (
          <label key={definition.id}>
            {definition.libelle}
            <input
              type={
                definition.type === "nombre"
                  ? "number"
                  : definition.type === "date"
                    ? "date"
                    : "text"
              }
              required={definition.obligatoire}
              value={(valeur as string | number) ?? ""}
              onChange={(e) =>
                majChamp(
                  definition.cle,
                  definition.type === "nombre"
                    ? e.target.value === ""
                      ? undefined
                      : Number(e.target.value)
                    : e.target.value,
                )
              }
            />
          </label>
        );
      })}
    </fieldset>
  );
}
