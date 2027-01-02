import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import {
  adherents,
  contacts,
  cotisations,
  relevesBancairesImports,
  relevesBancairesLignes,
} from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { proposerCotisations, suggererDonateurs } from "@/lib/rapprochement-bancaire";
import { Panel } from "@/components/ui";
import ImportReleveForm from "./import-form";
import LigneRapprochement from "./ligne-rapprochement";

export const dynamic = "force-dynamic";

export default async function RelevesBancairesPage() {
  // Garde de rôle (défense en profondeur) : la MATRICE est deny-by-default,
  // seule la table `relevesBancaires` autorise la lecture (administrateur,
  // gestionnaire, pilotage). Placée AVANT toute requête DB : un rôle non
  // autorisé ne doit même pas déclencher les selects de finance brute.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (
    !session ||
    !estAutorise(session.role as Role, "relevesBancaires", "lecture")
  ) {
    redirect("/");
  }

  const lignes = await db
    .select({
      id: relevesBancairesLignes.id,
      dateOperation: relevesBancairesLignes.dateOperation,
      libelle: relevesBancairesLignes.libelle,
      montant: relevesBancairesLignes.montant,
      statutRapprochement: relevesBancairesLignes.statutRapprochement,
      cotisationId: relevesBancairesLignes.cotisationId,
      donId: relevesBancairesLignes.donId,
      referenceFacture: relevesBancairesLignes.referenceFacture,
      nomFichier: relevesBancairesImports.nomFichier,
    })
    .from(relevesBancairesLignes)
    .leftJoin(
      relevesBancairesImports,
      eq(relevesBancairesLignes.importId, relevesBancairesImports.id),
    )
    .orderBy(desc(relevesBancairesLignes.dateOperation));

  const cotisationsNonPayees = await db
    .select({
      id: cotisations.id,
      annee: cotisations.annee,
      montant: cotisations.montant,
      adherentNom: contacts.nom,
    })
    .from(cotisations)
    .leftJoin(adherents, eq(cotisations.adherentId, adherents.id))
    .leftJoin(contacts, eq(adherents.contactId, contacts.id))
    .where(isNull(cotisations.datePaiement));

  const listeContacts = await db
    .select({ id: contacts.id, nom: contacts.nom })
    .from(contacts);

  const candidatsCotisations = cotisationsNonPayees.map((c) => ({
    id: c.id,
    adherentNom: c.adherentNom ?? "Adhérent supprimé",
    annee: c.annee,
    montant: c.montant,
  }));

  return (
    <main>
      <h1>Relevés bancaires</h1>
      <ImportReleveForm />
      <Panel cut title="Lignes importées">
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Libellé</th>
              <th>Montant</th>
              <th>Import</th>
              <th>Statut</th>
              <th>Rapprochement</th>
            </tr>
          </thead>
          <tbody>
            {lignes.length === 0 && (
              <tr>
                <td colSpan={6}>Aucun relevé bancaire pour le moment.</td>
              </tr>
            )}
            {lignes.map((ligne) => (
              <LigneRapprochement
                key={ligne.id}
                ligne={ligne}
                cotisationsSuggerees={proposerCotisations(
                  Number(ligne.montant),
                  candidatsCotisations,
                )}
                donateursSuggeres={suggererDonateurs(ligne.libelle, listeContacts)}
              />
            ))}
          </tbody>
        </table>
      </Panel>
    </main>
  );
}
