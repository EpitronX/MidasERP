import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import ScannerBillets from "./scanner-billets";

export const dynamic = "force-dynamic";

// Garde de rôle (défense en profondeur) : contrôle d'entrée = droit
// `lecture` sur `billets` (couvre administrateur, gestionnaire, `mc`
// — qui a `billets: ["lecture"]` dans la MATRICE — et `pilotage`).
// Le lien de navigation est restreint à `ecriture` (barre-navigation),
// mais la page reste accessible en direct à qui a la lecture ; l'écriture
// réelle (POST /api/billets/[id]/entree) est vérifiée par la route API.
// Placée AVANT tout rendu.
export default async function ScanBilletsPage() {
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "billets", "lecture")) {
    redirect("/");
  }

  return (
    <main>
      <h1>Scan billets</h1>
      <p>Visez le QR code du billet avec la caméra pour l&apos;enregistrer à l&apos;entrée.</p>
      <ScannerBillets />
    </main>
  );
}
