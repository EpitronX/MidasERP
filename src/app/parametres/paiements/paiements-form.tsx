"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type Masque = { configure: boolean; indice: string | null };
type Parametres = {
  stripeClePublique: string | null;
  stripeCleSecrete: Masque;
  stripeWebhookSecret: Masque;
  helloassoClientId: string | null;
  helloassoClientSecret: Masque;
  helloassoOrganisationSlug: string | null;
};

function champMasque(masque: Masque): string {
  return masque.configure ? `Configurée (…${masque.indice})` : "Non configurée";
}

export default function PaiementsForm({
  parametres,
  ibanCompteBancaire,
}: {
  parametres: Parametres | null;
  ibanCompteBancaire: string | null;
}) {
  const router = useRouter();
  const [stripeClePublique, setStripeClePublique] = useState(
    parametres?.stripeClePublique ?? "",
  );
  const [stripeCleSecrete, setStripeCleSecrete] = useState("");
  const [stripeWebhookSecret, setStripeWebhookSecret] = useState("");
  const [helloassoClientId, setHelloassoClientId] = useState(
    parametres?.helloassoClientId ?? "",
  );
  const [helloassoClientSecret, setHelloassoClientSecret] = useState("");
  const [helloassoOrganisationSlug, setHelloassoOrganisationSlug] = useState(
    parametres?.helloassoOrganisationSlug ?? "",
  );
  const [erreur, setErreur] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);
    setMessage(null);

    const response = await fetch("/api/parametres-paiements", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        stripeClePublique,
        stripeCleSecrete,
        stripeWebhookSecret,
        helloassoClientId,
        helloassoClientSecret,
        helloassoOrganisationSlug,
      }),
    });

    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Impossible d'enregistrer les modifications.");
      return;
    }

    setStripeCleSecrete("");
    setStripeWebhookSecret("");
    setHelloassoClientSecret("");
    setMessage("Connecteurs enregistrés.");
    router.refresh();
  }

  return (
    <form onSubmit={soumettre}>
      <fieldset>
        <legend>Stripe</legend>
        <label>
          Clé publique
          <input
            value={stripeClePublique}
            onChange={(e) => setStripeClePublique(e.target.value)}
          />
        </label>
        <label>
          Clé secrète ({champMasque(
            parametres?.stripeCleSecrete ?? { configure: false, indice: null },
          )})
          <input
            type="password"
            value={stripeCleSecrete}
            onChange={(e) => setStripeCleSecrete(e.target.value)}
            placeholder="Laisser vide pour conserver la clé actuelle"
          />
        </label>
        <label>
          Secret de signature webhook ({champMasque(
            parametres?.stripeWebhookSecret ?? { configure: false, indice: null },
          )})
          <input
            type="password"
            value={stripeWebhookSecret}
            onChange={(e) => setStripeWebhookSecret(e.target.value)}
            placeholder="Laisser vide pour conserver le secret actuel"
          />
        </label>
      </fieldset>

      <fieldset>
        <legend>HelloAsso</legend>
        <label>
          Identifiant client (Client ID)
          <input
            value={helloassoClientId}
            onChange={(e) => setHelloassoClientId(e.target.value)}
          />
        </label>
        <label>
          Secret client ({champMasque(
            parametres?.helloassoClientSecret ?? { configure: false, indice: null },
          )})
          <input
            type="password"
            value={helloassoClientSecret}
            onChange={(e) => setHelloassoClientSecret(e.target.value)}
            placeholder="Laisser vide pour conserver le secret actuel"
          />
        </label>
        <label>
          Slug de l&apos;organisation HelloAsso
          <input
            value={helloassoOrganisationSlug}
            onChange={(e) => setHelloassoOrganisationSlug(e.target.value)}
          />
        </label>
      </fieldset>

      <fieldset>
        <legend>Compte bancaire</legend>
        <p>
          IBAN utilisé pour les virements et affiché sur les factures :{" "}
          {ibanCompteBancaire ?? "non renseigné"} (
          <Link href="/parametres/documents">modifier dans Documents & numérotation</Link>
          ).
        </p>
      </fieldset>

      {erreur && <p role="alert">{erreur}</p>}
      {message && <p role="status">{message}</p>}
      <button type="submit">Enregistrer</button>
    </form>
  );
}
