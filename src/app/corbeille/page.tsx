import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifierJetonSession } from "@/lib/auth";
import { estAutorise, type Role } from "@/lib/autorisation";
import { ENTITES_CORBEILLE, listerCorbeille } from "@/lib/corbeille";
import BoutonRestaurer from "./bouton-restaurer";

export const dynamic = "force-dynamic";

const LIBELLES_ENTITES: Record<string, string> = {
  contacts: "Contact",
  evenements: "Événement",
  adherents: "Adhérent",
  paiements: "Paiement",
  mouvements: "Mouvement",
  billets: "Billet",
  financements: "Financement",
  cotisations: "Cotisation",
  budget: "Budget",
  materiel: "Matériel",
  echeances: "Échéance",
  artistes: "Artiste",
  lieux: "Lieu",
};

// La barre de navigation masque déjà ce lien pour les autres rôles (seul
// "administrateur" détient le droit "suppression" sur ces entités, voir
// MATRICE), mais on vérifie aussi ici, en défense en profondeur, qu'un
// accès direct à l'URL reste bloqué.
export default async function CorbeillePage() {
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "corbeille", "lecture")) {
    redirect("/");
  }

  const entitesAutorisees = ENTITES_CORBEILLE.filter((def) =>
    estAutorise(session.role as Role, def.cle, "suppression"),
  );
  const lignes = await listerCorbeille(entitesAutorisees);

  return (
    <main>
      <h1>Corbeille</h1>
      <p>
        Les lignes retirées restent restaurables ici pendant 30 jours. Passé
        ce délai, elles sont archivées (jamais supprimées physiquement).
      </p>
      <table>
        <thead>
          <tr>
            <th>Type</th>
            <th>Contenu</th>
            <th>Retiré le</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {lignes.map((ligne) => (
            <tr key={`${ligne.entite}-${ligne.id}`}>
              <td>{LIBELLES_ENTITES[ligne.entite] ?? ligne.entite}</td>
              <td>{ligne.resume}</td>
              <td>{new Date(ligne.supprimeLe).toLocaleString("fr-FR")}</td>
              <td>
                <BoutonRestaurer entite={ligne.entite} id={ligne.id} />
              </td>
            </tr>
          ))}
          {lignes.length === 0 && (
            <tr>
              <td colSpan={4}>La corbeille est vide.</td>
            </tr>
          )}
        </tbody>
      </table>
    </main>
  );
}
