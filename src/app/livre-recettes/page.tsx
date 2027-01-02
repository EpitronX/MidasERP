import LivreRecettesVue from "./livre-recettes-vue";

export const dynamic = "force-dynamic";

export default function LivreRecettesPage() {
  return (
    <main>
      <h1>Livre des recettes</h1>
      <p>
        Registre chronologique des recettes encaissées (auto-entrepreneur),
        avec cotisations URSSAF estimées et suivi des plafonds de
        franchise de TVA et de chiffre d&apos;affaires de la micro-entreprise.
      </p>
      <LivreRecettesVue />
    </main>
  );
}
