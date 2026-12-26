import ModerationModules from "./moderation-modules";

export const dynamic = "force-dynamic";

// Page interne (administrateur) : file de modération des soumissions de
// modules et des signalements, pour le store.midaserp.
export default function ModulesPage() {
  return (
    <main>
      <h1>Store de modules — modération</h1>
      <ModerationModules />
    </main>
  );
}
