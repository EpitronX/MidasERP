import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifierJetonSession } from "@/lib/auth";
import { obtenirParametresFinanciers } from "@/lib/previsionnel-tresorerie";
import ParametresFinanciersForm from "./parametres-financiers-form";

export const dynamic = "force-dynamic";

export default async function ParametresFinanciersPage() {
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (
    !session ||
    !["administrateur", "gestionnaire", "pilotage"].includes(session.role)
  ) {
    redirect("/");
  }

  const parametres = await obtenirParametresFinanciers();

  return (
    <main>
      <h1>Paramètres financiers</h1>
      <p>
        Profil d&apos;organisation et taux de réserve utilisés par le{" "}
        <a href="/pilotage">prévisionnel de trésorerie</a> pour estimer la
        part à mettre de côté (URSSAF, TVA). Modèle simplifié : un seul jeu
        de paramètres pour l&apos;association. Sans taux renseigné, la
        jauge de réserve reste affichée à 0 €, elle ne bloque jamais le
        reste du prévisionnel.
      </p>
      <ParametresFinanciersForm parametres={parametres} />
    </main>
  );
}
