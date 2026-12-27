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

  return (
    <main>
      <h1>Événements</h1>
      <Link href="/evenements/nouveau">Nouvel événement</Link>
      {" · "}
      <Link href={afficherArchives ? "/evenements" : "/evenements?archives=1"}>
        {afficherArchives
          ? "Masquer les événements archivés"
          : "Voir aussi les événements archivés"}
      </Link>
      {" · "}
      <Link href={voirRetardsSeulement ? "/evenements" : "/evenements?diffusion=retard"}>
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
