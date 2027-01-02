"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { parametresOrganisation } from "@/db/schema-metier";

type Parametres = InferSelectModel<typeof parametresOrganisation>;

const PROFILS = [
  { valeur: "association", libelle: "Association" },
  { valeur: "auto_entrepreneur", libelle: "Auto-entrepreneur (micro-entreprise)" },
  { valeur: "pme", libelle: "PME (société)" },
] as const;

const ACTIVITES_AE = [
  { valeur: "vente_marchandises", libelle: "Vente de marchandises" },
  { valeur: "prestations_bic", libelle: "Prestations de services (BIC)" },
  { valeur: "prestations_bnc", libelle: "Prestations de services (BNC)" },
  { valeur: "liberale_cipav", libelle: "Profession libérale (CIPAV)" },
] as const;

export default function ParametresOrganisationForm({
  parametres,
}: {
  parametres: Parametres | null;
}) {
  const router = useRouter();
  const [profil, setProfil] = useState<(typeof PROFILS)[number]["valeur"]>(
    (parametres?.profil as (typeof PROFILS)[number]["valeur"]) ?? "association",
  );
  const [activiteAutoEntrepreneur, setActiviteAutoEntrepreneur] = useState(
    parametres?.activiteAutoEntrepreneur ?? "prestations_bic",
  );
  const [regimeTva, setRegimeTva] = useState(
    parametres?.regimeTva ?? "franchise_base",
  );
  const [tvaExigibilite, setTvaExigibilite] = useState(
    parametres?.tvaExigibilite ?? "debits",
  );
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch("/api/parametres-organisation", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profil,
        activiteAutoEntrepreneur:
          profil === "auto_entrepreneur" ? activiteAutoEntrepreneur : null,
        regimeTva,
        tvaExigibilite,
      }),
    });

    if (!response.ok) {
      setErreur("Impossible d'enregistrer les paramètres.");
      return;
    }

    router.refresh();
  }

  return (
    <form onSubmit={soumettre}>
      <label>
        Profil d&apos;organisation
        <select
          value={profil}
          onChange={(e) => setProfil(e.target.value as typeof profil)}
        >
          {PROFILS.map((p) => (
            <option key={p.valeur} value={p.valeur}>
              {p.libelle}
            </option>
          ))}
        </select>
      </label>

      {profil === "auto_entrepreneur" && (
        <label>
          Activité (conditionne le taux de cotisation URSSAF)
          <select
            value={activiteAutoEntrepreneur}
            onChange={(e) =>
              setActiviteAutoEntrepreneur(
                e.target.value as typeof activiteAutoEntrepreneur,
              )
            }
          >
            {ACTIVITES_AE.map((a) => (
              <option key={a.valeur} value={a.valeur}>
                {a.libelle}
              </option>
            ))}
          </select>
        </label>
      )}

      <label>
        Régime de TVA
        <select
          value={regimeTva}
          onChange={(e) => setRegimeTva(e.target.value as typeof regimeTva)}
        >
          <option value="franchise_base">
            Franchise en base (art. 293 B du CGI, pas de TVA facturée)
          </option>
          <option value="reel">TVA au réel (facturée, multi-taux)</option>
        </select>
      </label>

      {regimeTva === "reel" && (
        <label>
          Exigibilité de la TVA
          <select
            value={tvaExigibilite}
            onChange={(e) =>
              setTvaExigibilite(e.target.value as typeof tvaExigibilite)
            }
          >
            <option value="debits">Sur les débits (vente de biens)</option>
            <option value="encaissements">
              Sur les encaissements (prestations de services)
            </option>
          </select>
        </label>
      )}

      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Enregistrer</button>
    </form>
  );
}
