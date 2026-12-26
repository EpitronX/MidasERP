"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";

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
  index = 0,
}: {
  href?: string;
  date?: string | null;
  titre: string;
  meta?: string;
  creatif: boolean;
  index?: number;
}) {
  const reduitMouvement = useReducedMotion();

  if (!creatif) {
    return (
      <li>
        {date && <strong>{date}</strong>} {date && "· "}
        {href ? <Link href={href}>{titre}</Link> : titre}
        {meta && <> ({meta})</>}
      </li>
    );
  }

  const [annee, mois, jour] = date?.split("-") ?? [];
  const libelleMois = mois ? MOIS_COURTS[Number(mois) - 1] : undefined;

  return (
    <motion.li
      className="carte-billet"
      initial={reduitMouvement ? false : { opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.4, delay: reduitMouvement ? 0 : index * 0.08 }}
      whileHover={reduitMouvement ? undefined : { y: -4, transition: { duration: 0.2 } }}
    >
      <div className="carte-billet__corps">
        {jour && (
          <div className="carte-billet__souche">
            <span className="carte-billet__souche-jour">{jour}</span>
            <span className="carte-billet__souche-mois">
              {libelleMois} {annee}
            </span>
          </div>
        )}
        <span className="carte-billet__titre">
          {href ? <Link href={href}>{titre}</Link> : titre}
        </span>
        {meta && <span className="carte-billet__meta">{meta}</span>}
      </div>
    </motion.li>
  );
}
