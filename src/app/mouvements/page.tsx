"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useListeCurseur } from "@/lib/use-liste-curseur";
import { useCreationOptimiste } from "@/lib/use-creation-optimiste";
import { TableVirtualisee } from "@/components/table-virtualisee";

interface Mouvement {
  id: string;
  date: string;
  poste: string;
  sens: string;
  montant: string;
}

function aujourdhuiISO() {
  return new Date().toISOString().slice(0, 10);
}

export default function MouvementsPage() {
  const requete = useListeCurseur<Mouvement>(["mouvements"], "/api/mouvements");

  const items = useMemo(
    () => requete.data?.pages.flatMap((page) => page.items) ?? [],
    [requete.data],
  );

  // "Dupliquer" (gain de temps en saisie) : reprend poste/sens/montant à la
  // date du jour, pour une écriture récurrente (ex. un loyer, un même achat
  // chaque mois) sans ressaisir le formulaire complet.
  const duplication = useCreationOptimiste<
    Mouvement,
    { date: string; poste: string; sens: string; montant: number }
  >(
    ["mouvements"],
    async (corps) => {
      const reponse = await fetch("/api/mouvements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(corps),
      });
      if (!reponse.ok) throw new Error("Impossible de dupliquer le mouvement.");
      return (await reponse.json()) as Mouvement;
    },
    (corps, idTemporaire) => ({
      id: idTemporaire,
      date: corps.date,
      poste: corps.poste,
      sens: corps.sens,
      montant: String(corps.montant),
    }),
  );

  return (
    <main>
      <h1>Mouvements</h1>
      <Link href="/mouvements/nouveau">Nouveau mouvement</Link>
      {requete.isLoading && <p>Chargement…</p>}
      {requete.isError && <p role="alert">Impossible de charger les mouvements.</p>}
      {!requete.isLoading && !requete.isError && (
        <TableVirtualisee
          colonnes={[
            { libelle: "Date" },
            { libelle: "Poste" },
            { libelle: "Sens" },
            { libelle: "Montant" },
            { libelle: "", largeur: "110px" },
          ]}
          items={items}
          clePour={(mouvement) => mouvement.id}
          renderCellules={(mouvement) => [
            <Link key="date" href={`/mouvements/${mouvement.id}`}>
              {mouvement.date}
            </Link>,
            mouvement.poste,
            mouvement.sens,
            `${mouvement.montant} €`,
            <button
              key="dupliquer"
              type="button"
              onClick={() =>
                duplication.mutate({
                  date: aujourdhuiISO(),
                  poste: mouvement.poste,
                  sens: mouvement.sens,
                  montant: Number(mouvement.montant),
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
