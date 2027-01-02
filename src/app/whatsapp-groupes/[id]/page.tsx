import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { whatsappGroupes } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { idSchema } from "@/lib/validation";
import GroupeWhatsappForm from "./groupe-whatsapp-form";

export const dynamic = "force-dynamic";

export default async function GroupeWhatsappPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // Garde de rôle (défense en profondeur) : identifiants de groupes d'un
  // service tiers externe. Placée AVANT toute requête DB.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (
    !session ||
    !estAutorise(session.role as Role, "whatsappGroupes", "lecture")
  ) {
    redirect("/");
  }

  const peutSupprimer = estAutorise(
    session.role as Role,
    "whatsappGroupes",
    "suppression",
  );

  const { id } = await params;

  // IDOR : un identifiant non UUID ne part jamais vers la base, il est
  // rejeté en 404 local.
  if (!idSchema.safeParse(id).success) {
    notFound();
  }

  const [groupe] = await db
    .select()
    .from(whatsappGroupes)
    .where(eq(whatsappGroupes.id, id))
    .limit(1);

  if (!groupe) {
    notFound();
  }

  return (
    <main>
      <h1>{groupe.nom}</h1>
      <GroupeWhatsappForm groupe={groupe} peutSupprimer={peutSupprimer} />
    </main>
  );
}
