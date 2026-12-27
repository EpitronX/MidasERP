"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useListeCurseur } from "@/lib/use-liste-curseur";
import { TableVirtualisee } from "@/components/table-virtualisee";

interface Adherent {
  id: string;
  dateAdhesion: string;
  alerte: boolean;
  contactNom: string | null;
}

export default function AdherentsPage() {
  const requete = useListeCurseur<Adherent>(["adherents"], "/api/adherents");

  const items = useMemo(
    () => requete.data?.pages.flatMap((page) => page.items) ?? [],
    [requete.data],
  );

  return (
    <main>
      <h1>Adhérents</h1>
      <Link href="/adherents/nouveau">Nouvel adhérent</Link>
      {requete.isLoading && <p>Chargement…</p>}
      {requete.isError && <p role="alert">Impossible de charger les adhérents.</p>}
      {!requete.isLoading && !requete.isError && (
        <TableVirtualisee
          colonnes={[
            { libelle: "Contact" },
            { libelle: "Date d'adhésion" },
            { libelle: "Alerte" },
          ]}
          items={items}
          clePour={(adherent) => adherent.id}
          renderCellules={(adherent) => [
            <Link key="contact" href={`/adherents/${adherent.id}`}>
              {adherent.contactNom ?? "Contact supprimé"}
            </Link>,
            adherent.dateAdhesion,
            adherent.alerte ? "Oui" : "Non",
          ]}
          aPlus={requete.hasNextPage}
          chargementSuivantEnCours={requete.isFetchingNextPage}
          onAtteintBas={() => requete.fetchNextPage()}
        />
      )}
    </main>
  );
}
