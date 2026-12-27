"use client";

// Modale non bloquante affichée quand une action est refusée faute de
// place sur l'offre actuelle (raison "plafond_atteint" renvoyée par les
// routes API, voir src/lib/adherents-quota.ts et
// src/lib/utilisateurs-quota.ts). Non bloquante : un bouton Fermer la
// retire sans quitter la page ni recharger quoi que ce soit d'autre dans
// l'application.
export default function ModaleMiseANiveau({
  message,
  onFermer,
}: {
  message: string;
  onFermer: () => void;
}) {
  return (
    <div className="modale-fond" role="dialog" aria-modal="true" aria-label="Mise à niveau">
      <div className="modale-mise-a-niveau">
        <h2>Passez à l&apos;offre supérieure</h2>
        <p>{message}</p>
        <p>
          Contactez-nous pour changer d&apos;offre, ou consultez le{" "}
          <a href="/aide">centre d&apos;aide</a>.
        </p>
        <button type="button" onClick={onFermer}>
          Fermer
        </button>
      </div>
    </div>
  );
}
