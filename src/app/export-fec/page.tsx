import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import ExportFecForm from "./export-fec-form";

export const dynamic = "force-dynamic";

// Garde de rôle (défense en profondeur) : aucune table MATRICE nommée
// `fec`/`export` (grep `src/lib/autorisation.ts` → 0 occurrence). Table la
// plus proche : `mouvements` — même droit que la barre de navigation
// (src/components/barre-navigation.tsx : /export-fec → table `mouvements`)
// et que l'API `/api/export-fec` (verifierDroit(request, "mouvements",
// "lecture")). Placée AVANT toute requête.
export default async function ExportFecPage() {
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "mouvements", "lecture")) {
    redirect("/");
  }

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
