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

// Carte façon billet de spectacle (D4), réservée à la vitrine des
// paliers payants (D7). Sans l'option (creatif=false), reste une liste
// sobre, cohérente avec le reste de la plateforme (D6).
export default function CarteBillet({
  href,
  date,
  titre,
  meta,
  creatif,
}: {
  href?: string;
  date?: string | null;
  titre: string;
  meta?: string;
  creatif: boolean;
}) {
  if (!creatif) {
    return (
      <li>
        {date && <strong>{date}</strong>} {date && "— "}
        {href ? <Link href={href}>{titre}</Link> : titre}
        {meta && <> ({meta})</>}
      </li>
    );
  }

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
