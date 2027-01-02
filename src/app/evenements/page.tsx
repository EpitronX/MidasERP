import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { evenements } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import {
  obtenirAvancementDiffusionPourEvenements,
  classeBadgeDiffusion,
  LIBELLES_ETAT_DIFFUSION,
} from "@/lib/diffusion";
import { Button, Panel, StatusPill } from "@/components/ui";
import styles from "./evenements.module.css";

export const dynamic = "force-dynamic";

function varianteStatutEvenement(
  statut: string,
): "confirme" | "attente" | "annule" {
  switch (statut) {
    case "confirme":
      return "confirme";
    case "annule":
      return "annule";
    case "prevu":
      return "attente";
    default:
      return "attente";
  }
}

function libelleStatutEvenement(statut: string): string {
  switch (statut) {
    case "prevu":
      return "Prévu";
    case "confirme":
      return "Confirmé";
    case "annule":
      return "Annulé";
    default:
      return statut;
  }
}

export default async function EvenementsPage({
  searchParams,
}: {
  searchParams: Promise<{ archives?: string; diffusion?: string }>;
}) {
  // Garde de rôle (défense en profondeur, même principe que /documents) :
  // la MATRICE est deny-by-default. Placée AVANT toute requête.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "evenements", "lecture")) {
    redirect("/");
  }

  const { archives, diffusion: filtreDiffusion } = await searchParams;
  const afficherArchives = archives === "1";
  const voirRetardsSeulement = filtreDiffusion === "retard";
  const currentSearchParams = new URLSearchParams();
  if (archives) currentSearchParams.set("archives", archives);
  if (filtreDiffusion) currentSearchParams.set("diffusion", filtreDiffusion);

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

  function hrefFiltres(
    archives: boolean,
    retard: boolean,
    currentSearch: URLSearchParams,
  ) {
    const params = new URLSearchParams(currentSearch);
    if (archives) params.set("archives", "1");
    else params.delete("archives");
    if (retard) params.set("diffusion", "retard");
    else params.delete("diffusion");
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
      <Panel
        cut
        title="Liste des événements"
        actions={
          <Button href="/evenements/nouveau" variant="primary" size="sm">
            Nouvel événement
          </Button>
        }
      >
        <div className={styles.toolbar}>
          <Button
            href={hrefFiltres(!afficherArchives, voirRetardsSeulement, currentSearchParams)}
            variant="ghost"
            size="sm"
          >
            {afficherArchives
              ? "Masquer les événements archivés"
              : "Voir aussi les événements archivés"}
          </Button>
          <Button
            href={hrefFiltres(afficherArchives, !voirRetardsSeulement, currentSearchParams)}
            variant="ghost"
            size="sm"
          >
            {voirRetardsSeulement
              ? "Voir tous les événements"
              : "Voir les retards de diffusion"}
          </Button>
        </div>
        <div className={styles.tableWrap}>
          <table className={styles.table} aria-label="Liste des événements">
            <thead>
              <tr>
                <th scope="col">Nom</th>
                <th scope="col">Date</th>
                <th scope="col">Statut</th>
                <th scope="col">Diffusion</th>
              </tr>
            </thead>
            <tbody>
              {listeAffichee.length === 0 && (
                <tr>
                  <td colSpan={4} className={styles.empty}>{messageVide}</td>
                </tr>
              )}
              {listeAffichee.map((evenement) => {
                const avancement = avancements[evenement.id];
                return (
                  <tr key={evenement.id}>
                    <td>
                      <Link href={`/evenements/${evenement.id}`} className={styles.rowLink}>
                        {evenement.nom}
                      </Link>
                    </td>
                    <td>{evenement.date}</td>
                    <td>
                      <StatusPill variant={varianteStatutEvenement(evenement.statut)}>
                        {libelleStatutEvenement(evenement.statut)}
                      </StatusPill>
                    </td>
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
        </div>
      </Panel>
    </main>
  );
}
