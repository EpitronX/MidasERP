"use client";

import { useEffect, useState } from "react";

type Demande = {
  id: string;
  statut: "en_attente" | "opposee" | "active" | "revoquee" | "expiree";
  declencheeLe: string;
  expireCarenceLe: string;
  activeeLe: string | null;
  finLe: string | null;
  roleDelegue: string;
  titulaireId: string;
  contactUtilisateurId: string;
};

const LIBELLES_STATUT: Record<Demande["statut"], string> = {
  en_attente: "En attente (délai de carence en cours)",
  opposee: "Refusée par le titulaire",
  active: "Active (accès délégué en cours)",
  revoquee: "Révoquée",
  expiree: "Expirée",
};

type Designation = { contactConfianceId: string; titulaireNom: string };

export default function MesAccesUrgencePage() {
  const [demandes, setDemandes] = useState<Demande[]>([]);
  const [designations, setDesignations] = useState<Designation[]>([]);
  const [moi, setMoi] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  async function recharger() {
    const response = await fetch("/api/moi/demandes-acces-urgence");
    if (response.ok) {
      const d = await response.json();
      setDemandes(d.demandes);
      setDesignations(d.designations);
      setMoi(d.moiId);
    }
  }

  async function declencher(contactConfianceId: string) {
    setErreur(null);
    const r = await fetch("/api/moi/demandes-acces-urgence", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contactConfianceId }),
    });
    if (!r.ok) setErreur("Impossible de déclencher la demande.");
    recharger();
  }

  useEffect(() => {
    recharger();
  }, []);

  async function opposer(id: string) {
    setErreur(null);
    const r = await fetch(`/api/demandes-acces-urgence/${id}/opposition`, {
      method: "POST",
    });
    if (!r.ok) setErreur("Impossible de s'opposer à cette demande.");
    recharger();
  }

  async function revoquer(id: string) {
    setErreur(null);
    const r = await fetch(`/api/demandes-acces-urgence/${id}/revocation`, {
      method: "POST",
    });
    if (!r.ok) setErreur("Impossible de révoquer cet accès.");
    recharger();
  }

  return (
    <main>
      <h1>Mes accès d&apos;urgence</h1>
      <p>
        Demandes où vous êtes titulaire du compte, ou tiers de confiance
        désigné. Voir <a href="/contacts-confiance">Continuité</a> pour
        désigner un tiers de confiance sur votre propre compte.
      </p>
      {erreur && <p role="alert">{erreur}</p>}
      {designations.length > 0 && (
        <>
          <h2>Comptes où vous êtes tiers de confiance</h2>
          <ul>
            {designations.map((d) => (
              <li key={d.contactConfianceId}>
                {d.titulaireNom}{" "}
                <button onClick={() => declencher(d.contactConfianceId)}>
                  Déclencher une demande d&apos;accès d&apos;urgence
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <table>
        <thead>
          <tr>
            <th>Statut</th>
            <th>Déclenchée le</th>
            <th>Fin du délai de carence</th>
            <th>Rôle délégué</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {demandes.map((d) => (
            <tr key={d.id}>
              <td>{LIBELLES_STATUT[d.statut]}</td>
              <td>{new Date(d.declencheeLe).toLocaleString("fr-FR")}</td>
              <td>{new Date(d.expireCarenceLe).toLocaleString("fr-FR")}</td>
              <td>{d.roleDelegue}</td>
              <td>
                {moi === d.titulaireId && d.statut === "en_attente" && (
                  <button onClick={() => opposer(d.id)}>
                    M&apos;opposer
                  </button>
                )}
                {moi === d.titulaireId &&
                  (d.statut === "en_attente" || d.statut === "active") && (
                    <button onClick={() => revoquer(d.id)}>Révoquer</button>
                  )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
