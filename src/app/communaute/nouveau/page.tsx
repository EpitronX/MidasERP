"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function NouvelleContributionPage() {
  const router = useRouter();
  const [type, setType] = useState<"module" | "questionnaire">("module");
  const [titre, setTitre] = useState("");
  const [description, setDescription] = useState("");
  const [urlRessource, setUrlRessource] = useState("");
  const [version, setVersion] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [nonConnecte, setNonConnecte] = useState(false);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);
    setNonConnecte(false);

    const response = await fetch("/api/communaute/contributions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type,
        titre,
        description,
        urlRessource: urlRessource || null,
        version: version || null,
      }),
    });

    if (response.status === 401) {
      setNonConnecte(true);
      return;
    }

    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Impossible d'envoyer la contribution.");
      return;
    }

    router.push("/communaute/mes-contributions");
    router.refresh();
  }

  return (
    <main>
      <h1>Partager une contribution</h1>
      <p>
        Votre fiche reste invisible du public tant qu&apos;un modérateur ne
        l&apos;a pas validée. Indiquez un lien vers la ressource réelle
        (dépôt de code, export de questionnaire...) : rien n&apos;est stocké
        ni exécuté ici.
      </p>
      {nonConnecte && (
        <p role="alert">
          Vous devez être connecté pour proposer une contribution.{" "}
          <Link href="/communaute/connexion">Se connecter</Link> ou{" "}
          <Link href="/communaute/inscription">créer un compte</Link>.
        </p>
      )}
      <form onSubmit={soumettre}>
        <label>
          Type
          <select
            value={type}
            onChange={(e) => setType(e.target.value as "module" | "questionnaire")}
          >
            <option value="module">Module</option>
            <option value="questionnaire">Questionnaire</option>
          </select>
        </label>
        <label>
          Titre
          <input value={titre} onChange={(e) => setTitre(e.target.value)} required />
        </label>
        <label>
          Description
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={6}
            required
          />
        </label>
        <label>
          Lien vers la ressource (dépôt, fichier...)
          <input
            type="url"
            value={urlRessource}
            onChange={(e) => setUrlRessource(e.target.value)}
          />
        </label>
        <label>
          Version (optionnelle)
          <input value={version} onChange={(e) => setVersion(e.target.value)} />
        </label>
        {erreur && <p role="alert">{erreur}</p>}
        <button type="submit">Soumettre à la modération</button>
      </form>
    </main>
  );
}
