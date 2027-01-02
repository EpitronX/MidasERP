import Link from "next/link";
import { languesCibles } from "@/lib/traduction";

// Traduction automatique recalculée chaque nuit (cf.
// src/scripts/traduire-vitrine.ts) : ce composant ne fait que lier vers
// la même page avec ?lang=xx, jamais d'appel de traduction à la volée.
export default function SelecteurLangue({
  cheminBase,
  langueActuelle,
}: {
  cheminBase: string;
  langueActuelle: string | null;
}) {
  const langues = languesCibles();
  if (langues.length === 0) return null;

  return (
    <nav aria-label="Choix de langue">
      <p>
        <Link
          href={cheminBase}
          hrefLang="fr"
          aria-current={langueActuelle ? undefined : "true"}
          style={{ padding: "0.25rem 0.375rem", display: "inline-block" }}
        >
          {langueActuelle ? "FR" : <strong>FR</strong>}
        </Link>
        {langues.map((langue) => {
          const active = langueActuelle === langue;
          return (
            <span key={langue}>
              <span aria-hidden="true">{" • "}</span>
              <Link
                href={`${cheminBase}?lang=${langue.toLowerCase()}`}
                hrefLang={langue.toLowerCase()}
                aria-current={active ? "true" : undefined}
                style={{ padding: "0.25rem 0.375rem", display: "inline-block" }}
              >
                {active ? <strong>{langue}</strong> : langue}
              </Link>
            </span>
          );
        })}
      </p>
    </nav>
  );
}
