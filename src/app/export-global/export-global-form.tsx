"use client";

import { useEffect, useState } from "react";

type Export = {
  id: string;
  statut: "en_attente" | "en_cours" | "termine" | "echec";
  tailleOctets: number | null;
  expireLe: string | null;
  erreur: string | null;
  createdAt: string;
  termineLe: string | null;
  demandeParNom: string;
  jeton: string;
};

const LIBELLE_STATUT: Record<Export["statut"], string> = {
  en_attente: "En attente",
  en_cours: "En cours de génération",
  termine: "Prêt",
  echec: "Échec",
};

function formatTaille(octets: number | null): string {
  if (!octets) return "—";
  const mo = octets / (1024 * 1024);
  return `${mo.toFixed(1)} Mo`;
}

export default function ExportGlobalForm() {
  const [liste, setListe] = useState<Export[]>([]);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function charger() {
    const reponse = await fetch("/api/export-global");
    if (reponse.ok) setListe(await reponse.json());
  }

  useEffect(() => {
    charger();
    // Rafraîchi automatiquement pendant qu'un export est en cours de
    // génération (peut prendre plusieurs minutes selon le volume de
    // pièces justificatives), sans que l'administrateur ait à recharger
    // la page.
    const intervalle = setInterval(charger, 10000);
    return () => clearInterval(intervalle);
  }, []);

  async function demanderExport() {
    setEnCours(true);
    setErreur(null);
    try {
      const reponse = await fetch("/api/export-global", { method: "POST" });
      if (!reponse.ok) {
        const corps = await reponse.json().catch(() => ({}));
        setErreur(corps.error ?? "Échec de la demande d'export.");
        return;
      }
      await charger();
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div>
      <button type="button" onClick={demanderExport} disabled={enCours}>
        {enCours ? "Demande en cours..." : "Demander un export complet"}
      </button>
      {erreur && <p role="alert">{erreur}</p>}

      <table>
        <thead>
          <tr>
            <th>Demandé le</th>
            <th>Par</th>
            <th>Statut</th>
            <th>Taille</th>
            <th>Lien valable jusqu&apos;au</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {liste.map((item) => (
            <tr key={item.id}>
              <td>{new Date(item.createdAt).toLocaleString("fr-FR")}</td>
              <td>{item.demandeParNom}</td>
              <td>
                {LIBELLE_STATUT[item.statut]}
                {item.statut === "echec" && item.erreur ? ` (${item.erreur})` : ""}
              </td>
              <td>{formatTaille(item.tailleOctets)}</td>
              <td>
                {item.expireLe
                  ? new Date(item.expireLe).toLocaleDateString("fr-FR")
                  : "—"}
              </td>
              <td>
                {item.statut === "termine" && (
                  <a
                    href={`/api/export-global/${item.id}/telecharger?jeton=${encodeURIComponent(item.jeton)}`}
                  >
                    Télécharger
                  </a>
                )}
              </td>
            </tr>
          ))}
          {liste.length === 0 && (
            <tr>
              <td colSpan={6}>Aucun export demandé pour le moment.</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
