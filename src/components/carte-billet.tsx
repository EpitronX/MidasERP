import Link from "next/link";

const MOIS_COURTS = [
  "janv.",
  "févr.",
  "mars",
  "avr.",
  "mai",
  "juin",
  "juil.",
  "août",
  "sept.",
  "oct.",
  "nov.",
  "déc.",
];

// Carte façon billet de spectacle (D4) : utilisée sur la vitrine publique
// pour les actualités et les événements à venir (D1/D5).
export default function CarteBillet({
  href,
  date,
  titre,
  meta,
}: {
  href?: string;
  date?: string | null;
  titre: string;
  meta?: string;
}) {
  const [annee, mois, jour] = date?.split("-") ?? [];
  const libelleMois = mois ? MOIS_COURTS[Number(mois) - 1] : undefined;

  return (
    <li className="carte-billet">
      {jour && (
        <div className="carte-billet__souche">
          <span className="carte-billet__souche-jour">{jour}</span>
          <span className="carte-billet__souche-mois">
            {libelleMois} {annee}
          </span>
        </div>
      )}
      <div className="carte-billet__corps">
        <span className="carte-billet__titre">
          {href ? <Link href={href}>{titre}</Link> : titre}
        </span>
        {meta && <span className="carte-billet__meta">{meta}</span>}
      </div>
    </li>
  );
}
