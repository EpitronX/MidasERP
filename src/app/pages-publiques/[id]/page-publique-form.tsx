"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { pagesPubliques } from "@/db/schema-metier";
import { rendreTexteRiche } from "@/lib/texte-riche";
import BoutonSuppression from "@/components/bouton-suppression";
import SelecteurPhotos from "@/components/selecteur-photos";
import { estExpiree } from "@/lib/expiration-pages";

type PagePublique = InferSelectModel<typeof pagesPubliques>;

export default function PagePubliqueForm({
  page,
  peutSupprimer = true,
}: {
  page: PagePublique;
  peutSupprimer?: boolean;
}) {
  const router = useRouter();
  const [titre, setTitre] = useState(page.titre);
  const [date, setDate] = useState(page.date ?? "");
  const [contenu, setContenu] = useState(page.contenu);
  const [photoUrls, setPhotoUrls] = useState(page.photoUrls ?? "");
  const [publie, setPublie] = useState(page.publie);
  const [erreur, setErreur] = useState<string | null>(null);
  const [renouvellement, setRenouvellement] = useState(false);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch(`/api/pages-publiques/${page.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        titre,
        date: date || null,
        contenu,
        photoUrls: photoUrls
          .split("\n")
          .map((url) => url.trim())
          .filter(Boolean),
        publie,
      }),
    });

    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Impossible d'enregistrer les modifications.");
      return;
    }

    router.refresh();
  }

  async function renouveler() {
    setRenouvellement(true);
    setErreur(null);

    const response = await fetch(`/api/pages-publiques/${page.id}/renouveler`, {
      method: "POST",
    });

    if (!response.ok) {
      setRenouvellement(false);
      setErreur("Impossible de renouveler cette page.");
      return;
    }

    const corps = await response.json();
    if (corps.url) {
      // Paiement requis (Stripe configuré) : la page n'est prolongée qu'au
      // retour du webhook, une fois le paiement confirmé.
      window.location.href = corps.url;
      return;
    }

    setRenouvellement(false);
    router.refresh();
  }

  return (
    <>
      {page.expireLe && (
        <p role={estExpiree(page.expireLe) ? "alert" : undefined}>
          {estExpiree(page.expireLe)
            ? `Page expirée depuis le ${page.expireLe} : invisible sur la vitrine jusqu'au renouvellement.`
            : `Expire le ${page.expireLe} (palier gratuit).`}{" "}
          <button type="button" onClick={renouveler} disabled={renouvellement}>
            Renouveler
          </button>
        </p>
      )}
      <form onSubmit={soumettre}>
        <label>
          Titre
          <input value={titre} onChange={(e) => setTitre(e.target.value)} required />
        </label>
        <label>
          Date (optionnelle)
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label>
          Contenu (**gras**, *italique*, lignes "- " pour une liste)
          <textarea
            value={contenu}
            onChange={(e) => setContenu(e.target.value)}
            rows={8}
            required
          />
        </label>
        <SelecteurPhotos value={photoUrls} onChange={setPhotoUrls} />
        <label>
          Publiée (visible des visiteurs)
          <input
            type="checkbox"
            checked={publie}
            onChange={(e) => setPublie(e.target.checked)}
          />
        </label>
        {erreur && <p role="alert">{erreur}</p>}
        <button type="submit">Enregistrer</button>
        <BoutonSuppression
          url={`/api/pages-publiques/${page.id}`}
          redirectionApres="/pages-publiques"
          afficher={peutSupprimer}
        />
      </form>
      <section>
        <h2>Aperçu</h2>
        <div dangerouslySetInnerHTML={{ __html: rendreTexteRiche(contenu) }} />
      </section>
    </>
  );
}
