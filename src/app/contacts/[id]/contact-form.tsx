"use client";

import type { InferSelectModel } from "drizzle-orm";
import { useRouter } from "next/navigation";
import { useState, useMemo } from "react";
import BoutonSuppression from "@/components/bouton-suppression";
import type { contacts } from "@/db/schema-metier";
import { suivreEvenementMetier } from "@/lib/openreplay";
import type { CandidatEntreprise } from "@/lib/recherche-entreprises";
import { normaliserTelephoneFR, getTypeTelephoneFR } from "@/lib/telephone-fr";

type Contact = InferSelectModel<typeof contacts>;

export default function ContactForm({
  contact,
  peutSupprimer = true,
}: {
  contact: Contact;
  peutSupprimer?: boolean;
}) {
  const router = useRouter();
  const [nom, setNom] = useState(contact.nom);
  const [email, setEmail] = useState(contact.email ?? "");
  const [telephone, setTelephone] = useState(contact.telephone ?? "");
  const [siret, setSiret] = useState(contact.siret ?? "");
  const [adresse, setAdresse] = useState(contact.adresse ?? "");
  const [tvaIntracommunautaire, setTvaIntracommunautaire] = useState(
    contact.tvaIntracommunautaire ?? "",
  );
  const [accepteEmails, setAccepteEmails] = useState(contact.accepteEmails);
  const [erreur, setErreur] = useState<string | null>(null);
  const [erreurRgpd, setErreurRgpd] = useState<string | null>(null);

  // Validation téléphone France temps réel
  const telephoneValidation = useMemo(() => normaliserTelephoneFR(telephone), [telephone]);
  const telephoneValide = telephoneValidation.valide;
  const telephoneType = telephoneValide ? getTypeTelephoneFR(telephone) : null;
  const telephoneAffiche = telephoneValidation.national; // format lisible 0X XX XX XX XX

  const [candidats, setCandidats] = useState<CandidatEntreprise[]>([]);
  const [rechercheEnCours, setRechercheEnCours] = useState(false);
  const [erreurRecherche, setErreurRecherche] = useState<string | null>(null);

  async function rechercherEntreprise() {
    if (!nom.trim()) return;
    setRechercheEnCours(true);
    setErreurRecherche(null);
    setCandidats([]);

    const response = await fetch(`/api/recherche-entreprises?q=${encodeURIComponent(nom)}`);
    setRechercheEnCours(false);

    if (!response.ok) {
      setErreurRecherche("Recherche indisponible, saisissez les informations manuellement.");
      return;
    }

    const resultats: CandidatEntreprise[] = await response.json();
    if (resultats.length === 0) {
      setErreurRecherche("Aucune entreprise trouvée pour ce nom.");
    }
    setCandidats(resultats);
  }

  function choisirCandidat(candidat: CandidatEntreprise) {
    setNom(candidat.nom);
    setSiret(candidat.siret ?? "");
    setAdresse(candidat.adresse ?? "");
    setTvaIntracommunautaire(candidat.tvaIntracommunautaire ?? "");
    setCandidats([]);
  }

  async function anonymiser() {
    if (
      !window.confirm(
        "Effacer définitivement le nom, l'e-mail, le téléphone et l'adresse de ce contact ? Ses adhésions, billets et paiements restent liés mais anonymisés. Action irréversible.",
      )
    ) {
      return;
    }
    setErreurRgpd(null);
    const response = await fetch(`/api/contacts/${contact.id}/anonymiser`, {
      method: "POST",
    });
    if (!response.ok) {
      setErreurRgpd("Impossible d'anonymiser ce contact.");
      return;
    }
    suivreEvenementMetier("contact_anonymise");
    router.refresh();
  }

  function suivreExport() {
    suivreEvenementMetier("contact_exporte");
  }

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch(`/api/contacts/${contact.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nom,
        email,
        telephone,
        siret,
        adresse,
        tvaIntracommunautaire,
        accepteEmails,
        version: contact.version,
      }),
    });

    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Impossible d'enregistrer les modifications.");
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
      <button
        type="button"
        onClick={rechercherEntreprise}
        disabled={rechercheEnCours || !nom.trim()}
      >
        {rechercheEnCours ? "Recherche…" : "Rechercher cette entreprise (SIRET)"}
      </button>
      {erreurRecherche && <p role="alert">{erreurRecherche}</p>}
      {candidats.length > 0 && (
        <ul>
          {candidats.map((candidat) => (
            <li key={candidat.siren}>
              <button type="button" onClick={() => choisirCandidat(candidat)}>
                {candidat.nom}
                {candidat.siret ? ` — SIRET ${candidat.siret}` : ""}
                {candidat.adresse ? ` — ${candidat.adresse}` : ""}
              </button>
            </li>
          ))}
        </ul>
      )}
      <label>
        Email
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label>
        Téléphone
        <input
          value={telephone}
          onChange={(e) => setTelephone(e.target.value)}
          placeholder="06 12 34 56 78 ou +33 6 12 34 56 78"
          aria-describedby={telephone ? "tel-feedback" : undefined}
        />
        {telephone && (
          <p id="tel-feedback" role="status" style={{ fontSize: "0.85em", marginTop: "0.25rem" }}>
            {telephoneValide ? (
              <>
                <span style={{ color: "#15803d" }}>✓ Valide</span>{" "}
                ({telephoneType === "mobile" ? "Mobile" : "Fixe"}) — Format : {telephoneAffiche}
              </>
            ) : (
              <span style={{ color: "#b91c1c" }}>{telephoneValidation.erreur || "Format invalide"}</span>
            )}
          </p>
        )}
      </label>
      <label>
        SIRET
        <input value={siret} onChange={(e) => setSiret(e.target.value)} maxLength={14} />
      </label>
      <label>
        Adresse
        <input value={adresse} onChange={(e) => setAdresse(e.target.value)} />
      </label>
      <label>
        TVA intracommunautaire
        <input
          value={tvaIntracommunautaire}
          onChange={(e) => setTvaIntracommunautaire(e.target.value)}
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={accepteEmails}
          onChange={(e) => setAccepteEmails(e.target.checked)}
        />
        Accepte les e-mails
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Enregistrer</button>
      <BoutonSuppression
        url={`/api/contacts/${contact.id}`}
        redirectionApres="/contacts"
        afficher={peutSupprimer}
      />
      <p>
        <a
          href={`/api/contacts/${contact.id}/export`}
          target="_blank"
          rel="noreferrer"
          onClick={suivreExport}
        >
          Exporter les données (RGPD, droit à la portabilité)
        </a>
      </p>
      <p>
        <button type="button" onClick={anonymiser}>
          Anonymiser (RGPD, droit à l&apos;effacement)
        </button>
        {erreurRgpd && <span role="alert"> {erreurRgpd}</span>}
      </p>
    </form>
  );
}
