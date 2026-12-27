"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useListeCurseur } from "@/lib/use-liste-curseur";
import { TableVirtualisee } from "@/components/table-virtualisee";

interface Billet {
  id: string;
  prix: string;
  dateAchat: string;
  source: string | null;
  evenementNom: string | null;
  contactNom: string | null;
}

export default function BilletsPage() {
  const requete = useListeCurseur<Billet>(["billets"], "/api/billets");

  const items = useMemo(
    () => requete.data?.pages.flatMap((page) => page.items) ?? [],
    [requete.data],
  );

  return (
    <main>
      <h1>Billets</h1>
      <Link href="/billets/nouveau">Nouveau billet</Link>
      {requete.isLoading && <p>Chargement…</p>}
      {requete.isError && <p role="alert">Impossible de charger les billets.</p>}
      {!requete.isLoading && !requete.isError && (
        <TableVirtualisee
          colonnes={[
            { libelle: "Événement" },
            { libelle: "Contact" },
            { libelle: "Prix" },
            { libelle: "Source" },
          ]}
          items={items}
          clePour={(billet) => billet.id}
          renderCellules={(billet) => [
            <Link key="evenement" href={`/billets/${billet.id}`}>
              {billet.evenementNom ?? "Événement supprimé"}
            </Link>,
            billet.contactNom ?? "—",
            `${billet.prix} €`,
            billet.source,
          ]}
          aPlus={requete.hasNextPage}
          chargementSuivantEnCours={requete.isFetchingNextPage}
          onAtteintBas={() => requete.fetchNextPage()}
        />
      )}
    </main>
  );
}
