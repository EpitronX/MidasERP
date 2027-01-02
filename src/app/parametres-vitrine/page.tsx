import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { vitrineInformations } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { portfolioActif } from "@/lib/vitrine-portfolio";
import ParametresVitrineForm from "./parametres-vitrine-form";

export const dynamic = "force-dynamic";

export default async function ParametresVitrinePage() {
  // Garde de rôle (défense en profondeur) : les informations de vitrine
  // sont publiques une fois le portfolio activé. Placée AVANT toute requête.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (
    !session ||
    !estAutorise(session.role as Role, "vitrineInformations", "lecture")
  ) {
    redirect("/");
  }

  const [informations] = await db.select().from(vitrineInformations).limit(1);
  const portfolio = await portfolioActif();

  return (
    <main>
      <h1>Paramètres de la vitrine</h1>
      {!portfolio && (
        <p role="alert">
          Option "portfolio vitrine" non activée sur votre offre : ces
          informations ne seront pas visibles tant qu'elle n'est pas
          activée. Contactez votre éditeur pour l'ajouter.
        </p>
      )}
      <p>
        Visible sur <code>/vitrine/informations</code>, et les événements à
        venir sur <code>/vitrine/evenements</code>, une fois l'option
        activée.
      </p>
      <ParametresVitrineForm informations={informations ?? null} />
    </main>
  );
}
