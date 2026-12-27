import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { champsPersonnalisesDefinitions } from "@/db/schema-metier";
import { verifierJetonSession } from "@/lib/auth";
import NouvelleDefinitionForm, { BoutonActif } from "./definitions-form";

export const dynamic = "force-dynamic";

const LIBELLES_ENTITE: Record<string, string> = {
  contact: "Contacts",
  adherent: "Adhérents",
  evenement: "Événements",
};

export default async function ChampsPersonnalisesPage() {
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || session.role !== "administrateur") {
    redirect("/");
  }

  const definitions = await db
    .select()
    .from(champsPersonnalisesDefinitions)
    .orderBy(asc(champsPersonnalisesDefinitions.entite), asc(champsPersonnalisesDefinitions.ordre));

  return (
    <main>
      <h1>Champs personnalisés</h1>
      <p>
        Ajoutez des propriétés propres à votre association sur les contacts,
        les adhérents et les événements, sans intervention technique.
      </p>
      <table>
        <thead>
          <tr>
            <th>Entité</th>
            <th>Clé</th>
            <th>Libellé</th>
            <th>Type</th>
            <th>Obligatoire</th>
            <th>Actif</th>
          </tr>
        </thead>
        <tbody>
          {definitions.map((definition) => (
            <tr key={definition.id}>
              <td>{LIBELLES_ENTITE[definition.entite] ?? definition.entite}</td>
              <td>{definition.cle}</td>
              <td>{definition.libelle}</td>
              <td>{definition.type}</td>
              <td>{definition.obligatoire ? "Oui" : "Non"}</td>
              <td>
                <BoutonActif definition={definition} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {definitions.length === 0 && <p>Aucun champ personnalisé pour l&apos;instant.</p>}
      <h2>Ajouter un champ</h2>
      <NouvelleDefinitionForm />
    </main>
  );
}
