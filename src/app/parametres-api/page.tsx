import Link from "next/link";
import { listerMesClesApi } from "@/lib/cles-api-registre";
import BoutonRevocationCle from "./bouton-revocation-cle";

export const dynamic = "force-dynamic";

export default async function ParametresApiPage() {
  const cles = await listerMesClesApi();

  return (
    <main>
      <h1>API publique</h1>
      <p>
        Clés permettant à un outil tiers de lire ou d&apos;écrire dans MIDAS, hors de
        l&apos;interface, avec des scopes restreints par module (ex. evenements:lecture).
        Documentation interactive : <a href="/api/docs">/api/docs</a> ; OpenAPI brute, y compris le
        catalogue des webhooks sortants pour une intégration n8n :{" "}
        <a href="/api/public/docs">/api/public/docs</a>.
      </p>

      {cles === undefined ? (
        <p>
          Le registre central est momentanément indisponible : impossible d&apos;afficher ou de
          créer des clés pour l&apos;instant.
        </p>
      ) : (
        <>
          <Link href="/parametres-api/nouvelle">Nouvelle clé</Link>
          <table>
            <thead>
              <tr>
                <th>Nom</th>
                <th>Scopes</th>
                <th>Dernière utilisation</th>
                <th>Statut</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {cles.map((cle) => (
                <tr key={cle.id}>
                  <td>{cle.nom}</td>
                  <td>{cle.scopes.join(", ")}</td>
                  <td>
                    {cle.derniereUtilisation
                      ? new Date(cle.derniereUtilisation).toLocaleString("fr-FR")
                      : "Jamais"}
                  </td>
                  <td>{cle.revoqueeLe ? "Révoquée" : "Active"}</td>
                  <td>{!cle.revoqueeLe && <BoutonRevocationCle id={cle.id} />}</td>
                </tr>
              ))}
              {cles.length === 0 && (
                <tr>
                  <td colSpan={5}>Aucune clé pour le moment.</td>
                </tr>
              )}
            </tbody>
          </table>
        </>
      )}
    </main>
  );
}
