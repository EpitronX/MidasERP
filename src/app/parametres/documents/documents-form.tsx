"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { parametresDocuments } from "@/db/schema-metier";

type Parametres = InferSelectModel<typeof parametresDocuments>;

const VALEURS_DEFAUT: Omit<Parametres, "id" | "updatedAt"> = {
  logoUrl: null,
  couleurAccent: "#1F2937",
  iban: null,
  mentionsLegales: null,
  prefixeFacture: "FAC",
  compteurFactureAnnee: new Date().getFullYear(),
  compteurFactureValeur: 0,
  compteurFactureVerrouille: false,
  prefixeCerfa: "CERFA",
  compteurCerfaAnnee: new Date().getFullYear(),
  compteurCerfaValeur: 0,
  compteurCerfaVerrouille: false,
};

export default function DocumentsForm({
  parametres,
}: {
  parametres: Parametres | null;
}) {
  const router = useRouter();
  const base = parametres ?? VALEURS_DEFAUT;

  const [logoUrl, setLogoUrl] = useState(base.logoUrl ?? "");
  const [couleurAccent, setCouleurAccent] = useState(base.couleurAccent ?? "#1F2937");
  const [iban, setIban] = useState(base.iban ?? "");
  const [mentionsLegales, setMentionsLegales] = useState(base.mentionsLegales ?? "");
  const [prefixeFacture, setPrefixeFacture] = useState(base.prefixeFacture);
  const [compteurFactureValeur, setCompteurFactureValeur] = useState(
    base.compteurFactureValeur,
  );
  const [compteurFactureVerrouille, setCompteurFactureVerrouille] = useState(
    base.compteurFactureVerrouille,
  );
  const [prefixeCerfa, setPrefixeCerfa] = useState(base.prefixeCerfa);
  const [compteurCerfaValeur, setCompteurCerfaValeur] = useState(
    base.compteurCerfaValeur,
  );
  const [compteurCerfaVerrouille, setCompteurCerfaVerrouille] = useState(
    base.compteurCerfaVerrouille,
  );
  const [erreur, setErreur] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const annee = new Date().getFullYear();

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);
    setMessage(null);

    const response = await fetch("/api/parametres-documents", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        logoUrl,
        couleurAccent,
        iban,
        mentionsLegales,
        prefixeFacture,
        compteurFactureAnnee: annee,
        compteurFactureValeur,
        compteurFactureVerrouille,
        prefixeCerfa,
        compteurCerfaAnnee: annee,
        compteurCerfaValeur,
        compteurCerfaVerrouille,
      }),
    });

    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Impossible d'enregistrer les modifications.");
      return;
    }

    setMessage("Paramètres enregistrés.");
    router.refresh();
  }

  return (
    <form onSubmit={soumettre}>
      <fieldset>
        <legend>Identité visuelle</legend>
        <label>
          URL du logo
          <input value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} />
        </label>
        <label>
          Couleur d&apos;accent
          <input
            type="color"
            value={couleurAccent}
            onChange={(e) => setCouleurAccent(e.target.value)}
          />
        </label>
      </fieldset>

      <fieldset>
        <legend>Mentions sur les PDF</legend>
        <label>
          IBAN affiché sur les factures
          <input value={iban} onChange={(e) => setIban(e.target.value)} />
        </label>
        <label>
          Mentions légales
          <textarea
            value={mentionsLegales}
            onChange={(e) => setMentionsLegales(e.target.value)}
            rows={4}
          />
        </label>
      </fieldset>

      <fieldset>
        <legend>Numérotation des factures</legend>
        <label>
          Préfixe
          <input
            value={prefixeFacture}
            onChange={(e) => setPrefixeFacture(e.target.value)}
            maxLength={20}
          />
        </label>
        <label>
          Prochain numéro ({prefixeFacture}-{annee}-XXXX)
          <input
            type="number"
            min={0}
            value={compteurFactureValeur}
            disabled={compteurFactureVerrouille}
            onChange={(e) => setCompteurFactureValeur(Number(e.target.value))}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={compteurFactureVerrouille}
            onChange={(e) => setCompteurFactureVerrouille(e.target.checked)}
            disabled={parametres?.compteurFactureVerrouille}
          />
          Verrouiller ce compteur (irréversible depuis cet écran une fois
          des factures déjà émises)
        </label>
      </fieldset>

      <fieldset>
        <legend>Numérotation des reçus Cerfa</legend>
        <label>
          Préfixe
          <input
            value={prefixeCerfa}
            onChange={(e) => setPrefixeCerfa(e.target.value)}
            maxLength={20}
          />
        </label>
        <label>
          Prochain numéro ({prefixeCerfa}-{annee}-XXXX)
          <input
            type="number"
            min={0}
            value={compteurCerfaValeur}
            disabled={compteurCerfaVerrouille}
            onChange={(e) => setCompteurCerfaValeur(Number(e.target.value))}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={compteurCerfaVerrouille}
            onChange={(e) => setCompteurCerfaVerrouille(e.target.checked)}
            disabled={parametres?.compteurCerfaVerrouille}
          />
          Verrouiller ce compteur (irréversible depuis cet écran une fois
          des reçus déjà émis)
        </label>
      </fieldset>

      {erreur && <p role="alert">{erreur}</p>}
      {message && <p role="status">{message}</p>}
      <button type="submit">Enregistrer</button>
    </form>
  );
}
