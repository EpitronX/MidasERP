"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { mouvements } from "@/db/schema-metier";
import BoutonSuppression from "@/components/bouton-suppression";
import { useCreationOptimiste } from "@/lib/use-creation-optimiste";
import {
  lireValeurHabituelle,
  memoriserValeurHabituelle,
} from "@/lib/valeur-habituelle";

type Mouvement = InferSelectModel<typeof mouvements>;

interface MouvementListe {
  id: string;
  date: string;
  poste: string;
  sens: string;
  montant: string;
}

function aujourdhuiISO() {
  return new Date().toISOString().slice(0, 10);
}

export default function MouvementForm({
  mouvement,
}: {
  mouvement?: Mouvement;
}) {
  const router = useRouter();
  // Valeurs par défaut intelligentes : date du jour, compte habituel
  // (mémorisé après la dernière saisie) pour limiter la ressaisie sur des
  // écritures répétitives (ex. mêmes postes d'achat chaque mois).
  const [date, setDate] = useState(mouvement?.date ?? aujourdhuiISO());
  const [poste, setPoste] = useState(mouvement?.poste ?? "");
  const [sens, setSens] = useState(mouvement?.sens ?? "");
  const [montant, setMontant] = useState(mouvement?.montant ?? "");
  const [justificatif, setJustificatif] = useState(
    mouvement?.justificatif ?? "",
  );
  const [rapproche, setRapproche] = useState(mouvement?.rapproche ?? false);
  const [compteNum, setCompteNum] = useState(
    mouvement?.compteNum ?? (mouvement ? "" : lireValeurHabituelle("mouvement-compte-num")),
  );
  const [compteLib, setCompteLib] = useState(
    mouvement?.compteLib ?? (mouvement ? "" : lireValeurHabituelle("mouvement-compte-lib")),
  );
  const [erreur, setErreur] = useState<string | null>(null);

  const creation = useCreationOptimiste<
    MouvementListe,
    {
      date: string;
      poste: string;
      sens: string;
      montant: number;
      justificatif: string | null;
      rapproche: boolean;
      compteNum: string | null;
      compteLib: string | null;
    }
  >(
    ["mouvements"],
    async (corps) => {
      const reponse = await fetch("/api/mouvements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(corps),
      });
      if (!reponse.ok) throw new Error("Impossible d'enregistrer le mouvement.");
      return (await reponse.json()) as MouvementListe;
    },
    (corps, idTemporaire) => ({
      id: idTemporaire,
      date: corps.date,
      poste: corps.poste,
      sens: corps.sens,
      montant: String(corps.montant),
    }),
  );

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    if (mouvement) {
      const response = await fetch(`/api/mouvements/${mouvement.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          poste,
          sens,
          montant: montant ? Number(montant) : undefined,
          justificatif: justificatif || null,
          rapproche,
          compteNum: compteNum || null,
          compteLib: compteLib || null,
        }),
      });

      if (!response.ok) {
        setErreur("Impossible d'enregistrer le mouvement.");
        return;
      }

      router.push("/mouvements");
      router.refresh();
      return;
    }

    memoriserValeurHabituelle("mouvement-compte-num", compteNum ?? "");
    memoriserValeurHabituelle("mouvement-compte-lib", compteLib ?? "");
    router.push("/mouvements");
    creation.mutate({
      date,
      poste,
      sens,
      montant: Number(montant),
      justificatif: justificatif || null,
      rapproche,
      compteNum: compteNum || null,
      compteLib: compteLib || null,
    });
  }

  return (
    <form onSubmit={soumettre}>
      <label>
        Date
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          required
        />
      </label>
      <label>
        Poste
        <input value={poste} onChange={(e) => setPoste(e.target.value)} required />
      </label>
      <label>
        Sens
        <input value={sens} onChange={(e) => setSens(e.target.value)} required />
      </label>
      <label>
        Montant (€)
        <input
          type="number"
          step="0.01"
          value={montant}
          onChange={(e) => setMontant(e.target.value)}
          required
        />
      </label>
      <label>
        Justificatif
        <input
          value={justificatif ?? ""}
          onChange={(e) => setJustificatif(e.target.value)}
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={rapproche}
          onChange={(e) => setRapproche(e.target.checked)}
        />
        Rapproché
      </label>
      <label>
        Numéro de compte (export FEC)
        <input
          value={compteNum ?? ""}
          onChange={(e) => setCompteNum(e.target.value)}
          placeholder="ex. 606100"
        />
      </label>
      <label>
        Libellé du compte
        <input
          value={compteLib ?? ""}
          onChange={(e) => setCompteLib(e.target.value)}
          placeholder="ex. Achats"
        />
      </label>
      {(erreur || creation.isError) && (
        <p role="alert">{erreur ?? "Impossible d'enregistrer le mouvement."}</p>
      )}
      <button type="submit">Enregistrer</button>
      {mouvement && (
        <BoutonSuppression
          url={`/api/mouvements/${mouvement.id}`}
          redirectionApres="/mouvements"
        />
      )}
    </form>
  );
}
