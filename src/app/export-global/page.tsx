import ExportGlobalForm from "./export-global-form";

export default function ExportGlobalPage() {
  return (
    <main>
      <h1>Export global de vos données</h1>
      <p>
        Exportez l&apos;intégralité de vos données et pièces justificatives
        (GED) dans une archive (CSV, JSON et PDF), traitée en tâche de fond
        puis téléchargeable via un lien sécurisé valable 7 jours.
      </p>
      <ExportGlobalForm />
    </main>
  );
}
