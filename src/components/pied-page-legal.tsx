import Link from "next/link";

// Lien vers les deux pages légales (RGPD, cadrage "Cadrer la conformité
// RGPD et les consentements"), sur chaque page publique de la vitrine.
export default function PiedPageLegal() {
  return (
    <p className="pied-page-legal">
      <Link href="/mentions-legales">Mentions légales</Link>
      {" · "}
      <Link href="/confidentialite">Politique de confidentialité</Link>
    </p>
  );
}
