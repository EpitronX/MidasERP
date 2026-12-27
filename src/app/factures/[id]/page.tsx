import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { factures, contacts, evenements } from "@/db/schema-metier";
import FactureActions from "./facture-actions";
import FactureBrouillonForm from "./facture-brouillon-form";

export const dynamic = "force-dynamic";

export default async function FacturePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [facture] = await db
    .select()
    .from(factures)
    .where(eq(factures.id, id))
    .limit(1);

  if (!facture) notFound();

  const [[contactsDisponibles, evenementsDisponibles], origine, avoirs] =
    await Promise.all([
      Promise.all([
        db.select({ id: contacts.id, nom: contacts.nom }).from(contacts),
        db.select({ id: evenements.id, nom: evenements.nom }).from(evenements),
      ]),
      facture.factureOrigineId
        ? db
            .select({ id: factures.id, numero: factures.numero })
            .from(factures)
            .where(eq(factures.id, facture.factureOrigineId))
            .limit(1)
            .then((r) => r[0] ?? null)
        : Promise.resolve(null),
      db
        .select({ id: factures.id, numero: factures.numero, montantTtc: factures.montantTtc })
        .from(factures)
        .where(eq(factures.factureOrigineId, id)),
    ]);

  return (
    <main>
      <h1>{facture.numero ?? "Brouillon"}</h1>
      <p>Statut : {facture.statut}</p>
      {origine && (
        <p>
          Avoir sur la facture <strong>{origine.numero}</strong>
          {facture.motifAvoir ? ` — ${facture.motifAvoir}` : ""}
        </p>
      )}
      {avoirs.length > 0 && (
        <p>
          Avoir(s) émis :{" "}
          {avoirs.map((a) => `${a.numero} (${a.montantTtc} €)`).join(", ")}
        </p>
      )}

      {facture.statut === "brouillon" ? (
        <FactureBrouillonForm
          facture={facture}
          contactsDisponibles={contactsDisponibles}
          evenementsDisponibles={evenementsDisponibles}
        />
      ) : (
        <>
          <table>
            <thead>
              <tr>
                <th>Libellé</th>
                <th>Quantité</th>
                <th>Prix unitaire HT</th>
              </tr>
            </thead>
            <tbody>
              {(
                facture.lignes as {
                  libelle: string;
                  quantite: number;
                  prixUnitaireHt: number;
                }[]
              ).map((ligne, index) => (
                <tr key={index}>
                  <td>{ligne.libelle}</td>
                  <td>{ligne.quantite}</td>
                  <td>{ligne.prixUnitaireHt.toFixed(2)} €</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>Total HT : {facture.montantHt} €</p>
          <p>TVA ({facture.tauxTva} %) : {facture.montantTva} €</p>
          <p>Total TTC : {facture.montantTtc} €</p>
        </>
      )}

      <FactureActions facture={facture} />
    </main>
  );
}
