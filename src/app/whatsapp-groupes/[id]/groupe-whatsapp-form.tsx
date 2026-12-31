"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { whatsappGroupes } from "@/db/schema-metier";
import BoutonSuppression from "@/components/bouton-suppression";

type GroupeWhatsapp = InferSelectModel<typeof whatsappGroupes>;

export default function GroupeWhatsappForm({
  groupe,
  peutSupprimer = true,
}: {
  groupe: GroupeWhatsapp;
  peutSupprimer?: boolean;
}) {
  const router = useRouter();
  const [nom, setNom] = useState(groupe.nom);
  const [groupeId, setGroupeId] = useState(groupe.groupeId ?? "");
  const [actif, setActif] = useState(groupe.actif);
  const [notifiePaiementSansFacture, setNotifiePaiementSansFacture] = useState(
    groupe.notifiePaiementSansFacture,
  );
  const [notifieTicketSupportOuvert, setNotifieTicketSupportOuvert] =
    useState(groupe.notifieTicketSupportOuvert);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch(`/api/whatsapp-groupes/${groupe.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nom,
        groupeId: groupeId || null,
        actif,
        notifiePaiementSansFacture,
        notifieTicketSupportOuvert,
      }),
    });

    if (!response.ok) {
      setErreur("Impossible d'enregistrer les modifications.");
      return;
    }

    router.refresh();
  }

  return (
    <form onSubmit={soumettre}>
      <label>
        Nom
        <input value={nom} onChange={(e) => setNom(e.target.value)} required />
      </label>
      <label>
        Identifiant du groupe WhatsApp
        <input
          value={groupeId}
          onChange={(e) => setGroupeId(e.target.value)}
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={actif}
          onChange={(e) => setActif(e.target.checked)}
        />
        Groupe actif
      </label>
      <label>
        <input
          type="checkbox"
          checked={notifiePaiementSansFacture}
          onChange={(e) => setNotifiePaiementSansFacture(e.target.checked)}
        />
        Prévenir pour un paiement enregistré sans facture reçue
      </label>
      <label>
        <input
          type="checkbox"
          checked={notifieTicketSupportOuvert}
          onChange={(e) => setNotifieTicketSupportOuvert(e.target.checked)}
        />
        Prévenir pour un nouveau ticket support ouvert
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Enregistrer</button>
      <BoutonSuppression
        url={`/api/whatsapp-groupes/${groupe.id}`}
        redirectionApres="/whatsapp-groupes"
        afficher={peutSupprimer}
      />
    </form>
  );
}
