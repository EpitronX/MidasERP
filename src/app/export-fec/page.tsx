import ExportFecForm from "./export-fec-form";

export const dynamic = "force-dynamic";

export default function ExportFecPage() {
  return (
    <main>
      <h1>Export FEC</h1>
      <p>
        Génère le Fichier des Écritures Comptables (norme de l&apos;article
        A47 A-1 du Livre des procédures fiscales) à partir des mouvements de
        trésorerie saisis dans l&apos;application, pour une période donnée.
      </p>
      <ExportFecForm />
    </main>
  );
}
