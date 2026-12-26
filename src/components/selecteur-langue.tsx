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
    <p>
      <Link href={cheminBase}>{langueActuelle ? "FR" : <strong>FR</strong>}</Link>
      {langues.map((langue) => (
        <span key={langue}>
          {" · "}
          <Link href={`${cheminBase}?lang=${langue.toLowerCase()}`}>
            {langueActuelle === langue ? <strong>{langue}</strong> : langue}
          </Link>
        </span>
      ))}
    </p>
  );
}
