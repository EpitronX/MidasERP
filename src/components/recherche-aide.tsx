"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { ArticleAide, ProfilAide } from "@/lib/aide-articles";
import { LIBELLES_PROFIL } from "@/lib/aide-articles";

const PROFILS: ProfilAide[] = ["commun", "auto_entrepreneur", "association", "pme"];

// Recherche et filtre par profil, côté client, sur la liste d'articles déjà
// chargée (pas d'appel réseau). Autonome vis-à-vis de la recherche globale
// Ctrl/Cmd+K (cmdk, PR #30, pas encore fusionnée) : une fois celle-ci
// disponible, les articles d'aide pourront y être indexés en plus de cette
// recherche locale, sans la remplacer.
export default function RechercheAide({ articles }: { articles: ArticleAide[] }) {
  const [requete, setRequete] = useState("");
  const [profil, setProfil] = useState<ProfilAide | "tous">("tous");

  const resultats = useMemo(() => {
    const q = requete.trim().toLowerCase();
    return articles.filter((article) => {
      const correspondProfil =
        profil === "tous" || article.profil === profil || article.profil === "commun";
      const correspondRequete =
        !q ||
        article.titre.toLowerCase().includes(q) ||
        article.contenu.toLowerCase().includes(q);
      return correspondProfil && correspondRequete;
    });
  }, [articles, requete, profil]);

  return (
    <div className="centre-aide">
      <label>
        Rechercher dans l&apos;aide
        <input
          type="search"
          value={requete}
          onChange={(e) => setRequete(e.target.value)}
          placeholder="Ex. URSSAF, FEC, reçu fiscal..."
        />
      </label>
      <div role="tablist" aria-label="Filtrer par profil">
        <button
          type="button"
          aria-pressed={profil === "tous"}
          onClick={() => setProfil("tous")}
        >
          Tous profils
        </button>
        {PROFILS.filter((p) => p !== "commun").map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={profil === p}
            onClick={() => setProfil(p)}
          >
            {LIBELLES_PROFIL[p]}
          </button>
        ))}
      </div>
      {resultats.length === 0 && <p>Aucun article ne correspond à votre recherche.</p>}
      <ul>
        {resultats.map((article) => (
          <li key={article.slug}>
            <Link href={`/aide/${article.slug}`}>{article.titre}</Link>
            {" — "}
            <span>{LIBELLES_PROFIL[article.profil]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
