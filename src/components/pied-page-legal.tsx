import Link from "next/link";

// Lien vers les pages légales (RGPD, cadrage "Cadrer la conformité RGPD et
// les consentements"), sur chaque page publique de la vitrine.
// /confidentialite : politique spécifique aux visiteurs de la vitrine d'un
// client. /confidentialite-rgpd : politique RGPD complète de l'éditeur
// (côté sous-traitant) et son modèle de DPA. /cgu-cgv : conditions
// d'utilisation et de vente de la plateforme.
export default function PiedPageLegal() {
  return (
    <p className="pied-page-legal">
      <Link href="/mentions-legales">Mentions légales</Link>
      {" · "}
      <Link href="/cgu-cgv">CGU/CGV</Link>
      {" · "}
      <Link href="/confidentialite">Politique de confidentialité</Link>
      {" · "}
      <Link href="/confidentialite-rgpd">Confidentialité et RGPD</Link>
    </p>
  );
}
