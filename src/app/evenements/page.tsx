"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { useListeCurseur } from "@/lib/use-liste-curseur";
import { useCreationOptimiste } from "@/lib/use-creation-optimiste";
import { TableVirtualisee } from "@/components/table-virtualisee";

interface Evenement {
  id: string;
  nom: string;
  date: string;
  statut: string;
  archive: boolean;
}

function aujourdhuiISO() {
  return new Date().toISOString().slice(0, 10);
}

export default function EvenementsPage() {
  const searchParams = useSearchParams();
  const afficherArchives = searchParams.get("archives") === "1";

  const urlBase = afficherArchives ? "/api/evenements?archives=1" : "/api/evenements";
  const requete = useListeCurseur<Evenement>(["evenements", { afficherArchives }], urlBase);

  const items = useMemo(
    () => requete.data?.pages.flatMap((page) => page.items) ?? [],
    [requete.data],
  );

  // "Dupliquer" (gain de temps en saisie) : recrée un événement identique à
  // la date du jour, à ajuster ensuite (nom, vraie date) plutôt que de
  // ressaisir tout le formulaire pour une série d'événements similaires.
  const duplication = useCreationOptimiste<Evenement, { nom: string; date: string }>(
    ["evenements", { afficherArchives: false }],
    async (corps) => {
      const reponse = await fetch("/api/evenements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(corps),
      });
      if (!reponse.ok) throw new Error("Impossible de dupliquer l'événement.");
      return (await reponse.json()) as Evenement;
    },
    (corps, idTemporaire) => ({
      id: idTemporaire,
      nom: corps.nom,
      date: corps.date,
      statut: "prevu",
      archive: false,
    }),
  );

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
      {requete.isLoading && <p>Chargement…</p>}
      {requete.isError && <p role="alert">Impossible de charger les événements.</p>}
      {!requete.isLoading && !requete.isError && (
        <TableVirtualisee
          colonnes={[
            { libelle: "Nom" },
            { libelle: "Date" },
            { libelle: "Statut" },
            { libelle: "", largeur: "110px" },
          ]}
          items={items}
          clePour={(evenement) => evenement.id}
          renderCellules={(evenement) => [
            <Link key="nom" href={`/evenements/${evenement.id}`}>
              {evenement.nom}
            </Link>,
            evenement.date,
            evenement.statut,
            <button
              key="dupliquer"
              type="button"
              onClick={() =>
                duplication.mutate({
                  nom: `${evenement.nom} (copie)`,
                  date: aujourdhuiISO(),
                })
              }
            >
              Dupliquer
            </button>,
          ]}
          aPlus={requete.hasNextPage}
          chargementSuivantEnCours={requete.isFetchingNextPage}
          onAtteintBas={() => requete.fetchNextPage()}
        />
      )}
    </main>
  );
}
