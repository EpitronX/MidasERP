"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function NouveauGroupeWhatsappPage() {
  const router = useRouter();
  const [nom, setNom] = useState("");
  const [groupeId, setGroupeId] = useState("");
  const [notifiePaiementSansFacture, setNotifiePaiementSansFacture] =
    useState(true);
  const [notifieTicketSupportOuvert, setNotifieTicketSupportOuvert] =
    useState(true);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch("/api/whatsapp-groupes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nom,
        groupeId: groupeId || null,
        notifiePaiementSansFacture,
        notifieTicketSupportOuvert,
      }),
    });

    if (!response.ok) {
      setErreur("Impossible de créer le groupe.");
      return;
    }

    router.push("/whatsapp-groupes");
    router.refresh();
  }

  return (
    <main>
      <h1>Nouveau groupe WhatsApp</h1>
      <form onSubmit={soumettre}>
        <label>
          Nom (ex. « Équipe MIDAS »)
          <input value={nom} onChange={(e) => setNom(e.target.value)} required />
        </label>
        <label>
          Identifiant du groupe WhatsApp (laisser vide tant que le groupe
          n&apos;est pas encore créé côté WhatsApp Business)
          <input
            value={groupeId}
            onChange={(e) => setGroupeId(e.target.value)}
          />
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
        <button type="submit">Créer</button>
      </form>
    </main>
  );
}
