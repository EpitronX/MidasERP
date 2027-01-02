import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { diffusionPlateformes } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import GestionPlateformes from "./gestion-plateformes";

export const dynamic = "force-dynamic";

export default async function DiffusionPlateformesPage() {
  // Garde de rôle (défense en profondeur) : la MATRICE est deny-by-default.
  // Placée AVANT toute requête.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (
    !session ||
    !estAutorise(session.role as Role, "diffusionPlateformes", "lecture")
  ) {
    redirect("/");
  }

  const liste = await db
    .select()
    .from(diffusionPlateformes)
    .orderBy(asc(diffusionPlateformes.ordre), asc(diffusionPlateformes.nom));

  const peutEcrire = estAutorise(
    session.role as Role,
    "diffusionPlateformes",
    "ecriture",
  );
  const peutSupprimer = estAutorise(
    session.role as Role,
    "diffusionPlateformes",
    "suppression",
  );

  const plateformes = liste.map((p) => ({
    id: p.id,
    nom: p.nom,
    obligatoire: p.obligatoire,
    ordre: p.ordre,
    actif: p.actif,
  }));

  return (
    <main>
      <h1>Plateformes de diffusion</h1>
      <p>
        Gérez les plateformes sur lesquelles les événements sont diffusés. Les
        modifications du caractère obligatoire ne s&apos;appliquent qu&apos;aux
        nouvelles diffusions.
      </p>
      <GestionPlateformes
        plateformes={plateformes}
        peutEcrire={peutEcrire}
        peutSupprimer={peutSupprimer}
      />
    </main>
  );
}
