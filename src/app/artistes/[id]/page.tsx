import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { artistes } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { idSchema } from "@/lib/validation";
import ArtisteForm from "./artiste-form";
import Chatter from "@/components/chatter/chatter";

export const dynamic = "force-dynamic";

export default async function ArtistePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // Garde de rôle (défense en profondeur, même principe que /documents) :
  // la MATRICE est deny-by-default, seuls administrateur/gestionnaire ont
  // `lecture` sur `artistes` (PII). Placée AVANT toute requête DB.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "artistes", "lecture")) {
    redirect("/");
  }

  const { id } = await params;

  // Segment d'URL attendu : uuid d'artiste (idSchema, cf. src/lib/validation.ts).
  if (!idSchema.safeParse(id).success) {
    notFound();
  }

  const [artiste] = await db
    .select()
    .from(artistes)
    .where(eq(artistes.id, id))
    .limit(1);

  if (!artiste) {
    notFound();
  }

  // Le bouton de suppression dépend du droit `artistes/suppression`
  // (MATRICE deny-by-default : administrateur seul — écart avec `lecture`
  // ouverte à gestionnaire) — la suppression serveur est déjà refusée par
  // la route API, on n'affiche pas un bouton qui échoue.
  const peutSupprimer = estAutorise(
    session.role as Role,
    "artistes",
    "suppression",
  );

  return (
    <main>
      <h1>{artiste.nom}</h1>
      <ArtisteForm artiste={artiste} peutSupprimer={peutSupprimer} />
      <Chatter entiteType="artiste" entiteId={artiste.id} />
    </main>
  );
}
