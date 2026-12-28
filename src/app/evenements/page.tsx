import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { evenements } from "@/db/schema-metier";
import {
  obtenirAvancementDiffusionPourEvenements,
  classeBadgeDiffusion,
  LIBELLES_ETAT_DIFFUSION,
} from "@/lib/diffusion";

export const dynamic = "force-dynamic";

export default async function EvenementsPage({
  searchParams,
}: {
  searchParams: Promise<{ archives?: string; diffusion?: string }>;
}) {
  const { archives, diffusion: filtreDiffusion } = await searchParams;
  const afficherArchives = archives === "1";
  const voirRetardsSeulement = filtreDiffusion === "retard";

  const liste = await db
    .select()
    .from(evenements)
    .where(afficherArchives ? undefined : eq(evenements.archive, false))
    .orderBy(desc(evenements.date));

  const avancements = await obtenirAvancementDiffusionPourEvenements(
    liste.map((e) => e.id),
    Object.fromEntries(liste.map((e) => [e.id, e.date])),
  );

  const listeAffichee = voirRetardsSeulement
    ? liste.filter((e) => avancements[e.id]?.enRetard)
    : liste;

  function hrefFiltres(archives: boolean, retard: boolean) {
    const params = new URLSearchParams();
    if (archives) params.set("archives", "1");
    if (retard) params.set("diffusion", "retard");
    const query = params.toString();
    return query ? `/evenements?${query}` : "/evenements";
  }

  const messageVide =
    voirRetardsSeulement && afficherArchives
      ? "Aucun événement archivé en retard de diffusion."
      : voirRetardsSeulement
        ? "Aucun événement en retard de diffusion."
        : afficherArchives
          ? "Aucun événement archivé."
          : "Aucun événement pour le moment.";

  return (
    <main>
      <h1>Événements</h1>
      <Link href="/evenements/nouveau">Nouvel événement</Link>
      {" · "}
      <Link href={hrefFiltres(!afficherArchives, voirRetardsSeulement)}>
        {afficherArchives
          ? "Masquer les événements archivés"
          : "Voir aussi les événements archivés"}
      </Link>
      {" · "}
      <Link href={hrefFiltres(afficherArchives, !voirRetardsSeulement)}>
        {voirRetardsSeulement
          ? "Voir tous les événements"
          : "Voir les retards de diffusion"}
      </Link>
      <table>
        <thead>
          <tr>
            <th>Nom</th>
            <th>Date</th>
            <th>Statut</th>
            <th>Diffusion</th>
          </tr>
        </thead>
        <tbody>
          {listeAffichee.length === 0 && (
            <tr>
              <td colSpan={4}>{messageVide}</td>
            </tr>
          )}
          {listeAffichee.map((evenement) => {
            const avancement = avancements[evenement.id];
            return (
              <tr key={evenement.id}>
                <td>
                  <Link href={`/evenements/${evenement.id}`}>
                    {evenement.nom}
                  </Link>
                </td>
                <td>{evenement.date}</td>
                <td>{evenement.statut}</td>
                <td>
                  {evenement.communicationForcee ? (
                    "N/A"
                  ) : avancement ? (
                    <Link
                      href={`/evenements/${evenement.id}`}
                      className={classeBadgeDiffusion(avancement.etat)}
                      title={LIBELLES_ETAT_DIFFUSION[avancement.etat]}
                    >
                      {avancement.avancement}
                    </Link>
                  ) : (
                    "—"
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </main>
  );
}
