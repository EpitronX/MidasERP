"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";

export default function SignalerModulePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const router = useRouter();
  const [motif, setMotif] = useState("");
  const [description, setDescription] = useState("");
  const [emailSignalant, setEmailSignalant] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoye, setEnvoye] = useState(false);
  const [enCours, setEnCours] = useState(false);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);
    setEnCours(true);

    try {
      const response = await fetch(
        `/api/store/modules/${encodeURIComponent(slug)}/signalements`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ motif, description, emailSignalant: emailSignalant || null }),
        },
      );

      if (!response.ok) {
        const corps = await response.json().catch(() => null);
        setErreur(corps?.error ?? "Impossible d'envoyer le signalement.");
        return;
      }

      setEnvoye(true);
    } catch {
      setErreur("Impossible d'envoyer le signalement.");
    } finally {
      setEnCours(false);
    }
  }

  if (envoye) {
    return (
      <main>
        <h1>Signalement envoyé</h1>
        <p>Merci, il sera examiné par l&apos;équipe MIDAS ERP.</p>
        <button onClick={() => router.push(`/store/${encodeURIComponent(slug)}`)}>Retour au module</button>
      </main>
    );
  }

  return (
    <main>
      <h1>Signaler ce module</h1>
      <form onSubmit={soumettre}>
        <label>
          Motif
          <input value={motif} onChange={(e) => setMotif(e.target.value)} required />
        </label>
        <label>
          Description (facultatif)
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        <label>
          Votre e-mail (facultatif, pour être recontacté)
          <input
            type="email"
            value={emailSignalant}
            onChange={(e) => setEmailSignalant(e.target.value)}
          />
        </label>
        {erreur && <p role="alert">{erreur}</p>}
        <button type="submit" disabled={enCours}>
          Envoyer le signalement
        </button>
      </form>
    </main>
  );
}
