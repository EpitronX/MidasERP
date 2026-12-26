import { notFound, redirect } from "next/navigation";
import { obtenirOuCreerFilContribution } from "@/db/forum-communaute";

export const dynamic = "force-dynamic";

// Point d'entrée depuis la fiche d'une contribution : trouve (ou crée) le
// fil de discussion qui lui est associé, puis redirige vers sa page.
export default async function FilContributionPage({
  params,
}: {
  params: Promise<{ contributionId: string }>;
}) {
  const { contributionId } = await params;
  const fil = await obtenirOuCreerFilContribution(contributionId);
  if (!fil) {
    notFound();
  }
  redirect(`/communaute/forum/${fil.id}`);
}
