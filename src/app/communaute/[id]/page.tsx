import { cookies } from "next/headers";
import Link from "next/link";
import { eq, sql } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { contributionsCommunaute } from "@/db/schema";
import { verifierJetonSession } from "@/lib/auth";
import FormulaireSignalement from "./formulaire-signalement";

export const dynamic = "force-dynamic";

const LIBELLES_TYPE: Record<string, string> = {
  module: "Module",
  questionnaire: "Questionnaire",
};

const LIBELLES_STATUT: Record<string, string> = {
  soumis: "En attente de modération (non visible du public)",
  publie: "Publiée",
  rejete: "Rejetée",
  suspendu: "Suspendue",
};

export default async function ContributionCommunautePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [contribution] = await db
    .select()
    .from(contributionsCommunaute)
    .where(eq(contributionsCommunaute.id, id))
    .limit(1);

  if (!contribution) {
    notFound();
  }

  let affichee = contribution;

  if (contribution.statut === "publie") {
    const [miseAJour] = await db
      .update(contributionsCommunaute)
      .set({ vues: sql`${contributionsCommunaute.vues} + 1` })
      .where(eq(contributionsCommunaute.id, id))
      .returning();
    affichee = miseAJour;
  } else {
    const magasinCookies = await cookies();
    const session = verifierJetonSession(
      magasinCookies.get("session_communaute")?.value ?? "",
    );
    const autorise =
      session &&
      (session.role === "moderateur" || session.userId === contribution.contributeurId);
    if (!autorise) {
      notFound();
    }
  }

  return (
    <main>
      <h1>{affichee.titre}</h1>
      <p>
        {LIBELLES_TYPE[affichee.type] ?? affichee.type}
        {affichee.version ? ` · v${affichee.version}` : ""}
        {" · "}
        {LIBELLES_STATUT[affichee.statut] ?? affichee.statut}
      </p>
      {affichee.motifDecision && (
        <p>
          <strong>Motif de la décision de modération :</strong>{" "}
          {affichee.motifDecision}
        </p>
      )}
      <p>{affichee.description}</p>
      {affichee.urlRessource && (
        <p>
          Ressource :{" "}
          <a href={affichee.urlRessource} target="_blank" rel="noopener noreferrer">
            {affichee.urlRessource}
          </a>
        </p>
      )}
      <p>
        <strong>Important :</strong> cette fiche ne fait que présenter la
        contribution. Son contenu n&apos;est ni exécuté ni installé
        automatiquement ici. Toute activation chez un client se fait ailleurs,
        avec une validation explicite (store.midaserp).
      </p>
      {affichee.statut === "publie" && (
        <p>
          <Link href={`/communaute/forum/contribution/${id}`}>
            Discuter de cette contribution
          </Link>
        </p>
      )}
      {affichee.statut === "publie" && <FormulaireSignalement contributionId={id} />}
    </main>
  );
}
