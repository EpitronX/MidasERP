import { ARTICLES_AIDE } from "@/lib/aide-articles";
import RechercheAide from "@/components/recherche-aide";

export const dynamic = "force-dynamic";

// Centre d'aide structuré par profil d'organisation (Auto-entrepreneur,
// Association, PME), voir src/lib/aide-articles.ts. Destiné aux
// utilisateurs connectés (pas ajouté aux chemins publics du proxy
// applicatif).
export default function AidePage() {
  return (
    <main>
      <h1>Centre d&apos;aide</h1>
      <p>
        Choisissez votre profil pour filtrer les articles qui vous concernent,
        en plus des articles communs à tous les profils.
      </p>
      <RechercheAide articles={ARTICLES_AIDE} />
    </main>
  );
}
