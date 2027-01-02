"use client";

import type { InferSelectModel } from "drizzle-orm";
import { useRouter } from "next/navigation";
import { useState } from "react";
import BoutonSuppression from "@/components/bouton-suppression";
import type { billets, contacts, evenements } from "@/db/schema-metier";
import { suivreEvenementMetier } from "@/lib/openreplay";
import { genererLiensCalendrier, genererBoutonCalendrier } from "@/lib/ajouter-calendrier";

type Billet = InferSelectModel<typeof billets>;
type Evenement = Pick<InferSelectModel<typeof evenements>, "id" | "nom" | "date" | "lieuId"> & {
  lieuNom?: string | null;
  lieuAdresse?: string | null;
  lieuVille?: string | null;
};

type EvenementSimple = Pick<InferSelectModel<typeof evenements>, "id" | "nom">;
type Contact = Pick<InferSelectModel<typeof contacts>, "id" | "nom">;

export default function BilletForm({
  billet,
  evenement,
  evenementsDisponibles,
  contactsDisponibles,
  peutSupprimer = true,
}: {
  billet?: Billet;
  evenement?: Evenement | null;
  evenementsDisponibles: EvenementSimple[];
  contactsDisponibles: Contact[];
  /** Droit `billets/suppression` évalué côté serveur (page [id]) ;
   *  défaut `true` pour `billets/nouveau` et tout appelant sans droit. */
  peutSupprimer?: boolean;
}) {
  const router = useRouter();
  const [evenementId, setEvenementId] = useState(billet?.evenementId ?? "");
  const [contactId, setContactId] = useState(billet?.contactId ?? "");
  const [prix, setPrix] = useState(billet?.prix ?? "");
  const [source, setSource] = useState(billet?.source ?? "");
  const [erreur, setErreur] = useState<string | null>(null);
  const [annulationEnCours, setAnnulationEnCours] = useState(false);

  async function annuler() {
    if (!billet) return;
    if (!window.confirm("Confirmez-vous l'annulation de ce billet ?")) return;

    setErreur(null);
    setAnnulationEnCours(true);
    const response = await fetch(`/api/billets/${billet.id}/annuler`, {
      method: "POST",
    });
    setAnnulationEnCours(false);

    if (!response.ok) {
      setErreur("Impossible d'annuler ce billet.");
      return;
    }

    router.refresh();
  }

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const url = billet ? `/api/billets/${billet.id}` : "/api/billets";
    const methode = billet ? "PATCH" : "POST";

    // Idempotency-Key requis pour routes avecIdempotence requis (POST billet)
    const idempotencyKey = crypto.randomUUID();

    const response = await fetch(url, {
      method: methode,
      headers: {
        "Content-Type": "application/json",
        ...(methode === "POST" ? { "Idempotency-Key": idempotencyKey } : {}),
      },
      body: JSON.stringify({
        evenementId,
        contactId: contactId || null,
        prix: prix ? Number(prix) : undefined,
        source: source || null,
        // La route PATCH exige `champVersion` (version lue) pour détecter une
        // édition concurrente : on l'envoie uniquement en édition, jamais en création.
        ...(billet ? { version: billet.version } : {}),
      }),
    });

    if (!response.ok) {
      setErreur("Impossible d'enregistrer le billet.");
      return;
    }

    if (!billet) {
      suivreEvenementMetier("billet_vendu", { source: source || "inconnue" });
    }
    router.push("/billets");
    router.refresh();
  }

  // Génère les liens calendrier si billet confirmé et événement disponible
  const liensCalendrier = evenement && billet?.statut === "confirmé"
    ? genererLiensCalendrier({
        titre: evenement.nom,
        dateDebut: evenement.date,
        lieu: evenement.lieuNom ?? undefined,
        adresse: evenement.lieuAdresse && evenement.lieuVille
          ? `${evenement.lieuAdresse}, ${evenement.lieuVille}`
          : evenement.lieuAdresse ?? undefined,
        urlBillet: typeof window !== "undefined" ? `${window.location.origin}/billets/${billet?.id}` : undefined,
        uid: billet?.id,
      })
    : null;

  return (
    <form onSubmit={soumettre}>
      <label>
        Événement
        <select
          value={evenementId}
          onChange={(e) => setEvenementId(e.target.value)}
          required
        >
          <option value="" disabled>
            Choisir un événement
          </option>
          {evenementsDisponibles.map((evenement) => (
            <option key={evenement.id} value={evenement.id}>
              {evenement.nom}
            </option>
          ))}
        </select>
      </label>
      <label>
        Contact
        <select value={contactId} onChange={(e) => setContactId(e.target.value)}>
          <option value="">Aucun</option>
          {contactsDisponibles.map((contact) => (
            <option key={contact.id} value={contact.id}>
              {contact.nom}
            </option>
          ))}
        </select>
      </label>
      <label>
        Prix (€)
        <input
          type="number"
          step="0.01"
          min="0"
          value={prix}
          onChange={(e) => setPrix(e.target.value)}
          required
        />
      </label>
      <label>
        Source
        <input value={source ?? ""} onChange={(e) => setSource(e.target.value)} />
      </label>
      {billet && (
        <p>
          Statut :{" "}
          {billet.statut === "liste_attente"
            ? `Liste d'attente (rang ${billet.rangListeAttente ?? "?"})`
            : billet.statut === "annule"
              ? "Annulé"
              : "Confirmé"}
        </p>
      )}
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Enregistrer</button>
      {billet && billet.statut !== "annule" && (
        <button type="button" onClick={annuler} disabled={annulationEnCours}>
          Annuler ce billet
        </button>
      )}
      {billet && (
        <BoutonSuppression
          url={`/api/billets/${billet.id}`}
          redirectionApres="/billets"
          afficher={peutSupprimer}
        />
      )}
      {liensCalendrier && evenement && (
        <section style={{ marginTop: "1.5rem", paddingTop: "1rem", borderTop: "1px solid #e5e7eb" }}>
          <h3>Ajouter au calendrier</h3>
          <div dangerouslySetInnerHTML={{ __html: genererBoutonCalendrier({
            titre: evenement.nom,
            dateDebut: evenement.date,
            lieu: evenement.lieuNom ?? undefined,
            adresse: evenement.lieuAdresse && evenement.lieuVille
              ? `${evenement.lieuAdresse}, ${evenement.lieuVille}`
              : evenement.lieuAdresse ?? undefined,
            urlBillet: typeof window !== "undefined" ? `${window.location.origin}/billets/${billet?.id}` : undefined,
            uid: billet?.id,
          }) }} />
        </section>
      )}
    </form>
  );
}