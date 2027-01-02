import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { pagesPubliques } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { idSchema } from "@/lib/validation";
import PagePubliqueForm from "./page-publique-form";

export const dynamic = "force-dynamic";

export default async function PagePubliquePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ renouvellement?: string }>;
}) {
  // Garde de rôle (défense en profondeur) : la page édite un contenu
  // public (/vitrine, /widget). Placée AVANT toute requête.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (
    !session ||
    !estAutorise(session.role as Role, "pagesPubliques", "lecture")
  ) {
    redirect("/");
  }

  // Droit de suppression (MATRICE : administrateur seul) → le bouton
  // n'est rendu que pour les rôles qui peuvent réellement supprimer.
  const peutSupprimer = estAutorise(
    session.role as Role,
    "pagesPubliques",
    "suppression",
  );

  const { id } = await params;
  const { renouvellement } = await searchParams;

  // IDOR : un identifiant non UUID ne part jamais vers la base, il est
  // rejeté en 404 local.
  if (!idSchema.safeParse(id).success) {
    notFound();
  }

  const [page] = await db
    .select()
    .from(pagesPubliques)
    .where(eq(pagesPubliques.id, id))
    .limit(1);

  if (!page) {
    notFound();
  }

  return (
    <main>
      <h1>{page.titre}</h1>
      {renouvellement === "en_cours" && (
        <p>
          Paiement reçu : la page sera prolongée sous quelques instants
          (confirmation en cours de traitement).
        </p>
      )}
      {renouvellement === "annule" && <p>Renouvellement annulé.</p>}
      <PagePubliqueForm page={page} peutSupprimer={peutSupprimer} />
    </main>
  );
}
