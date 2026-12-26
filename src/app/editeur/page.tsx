import Link from "next/link";
import { and, count, eq, gte, lt, lte, or, isNull } from "drizzle-orm";
import { db } from "@/db";
import { abonnements, clients, deploiements, erreurs, tickets } from "@/db/schema";

export const dynamic = "force-dynamic";

const PALIERS = ["decouverte", "essentiel", "pro", "custom"] as const;
const LIBELLE_PALIER: Record<string, string> = {
  decouverte: "Découverte",
  essentiel: "Essentiel",
  pro: "Pro",
  custom: "Custom",
};

// Une vérification de licence silencieuse depuis plus de 48h (D13 :
// non bloquante côté client, donc on ne coupe rien, mais ça mérite un
// coup d'œil côté éditeur).
const SEUIL_DEPLOIEMENT_SILENCIEUX_H = 48;
const SEUIL_EXPIRATION_PROCHE_J = 15;

export default async function TableauDeBordEditeurPage() {
  const maintenant = new Date();
  const dansQuinzeJours = new Date(
    maintenant.getTime() + SEUIL_EXPIRATION_PROCHE_J * 24 * 60 * 60 * 1000,
  );
  const ilYA48h = new Date(
    maintenant.getTime() - SEUIL_DEPLOIEMENT_SILENCIEUX_H * 60 * 60 * 1000,
  );

  const [nombreClients] = await db.select({ valeur: count() }).from(clients);

  const parPalier = await db
    .select({ palier: abonnements.palier, valeur: count() })
    .from(abonnements)
    .where(eq(abonnements.statut, "actif"))
    .groupBy(abonnements.palier);
  const totauxParPalier = Object.fromEntries(
    parPalier.map((ligne) => [ligne.palier, ligne.valeur]),
  );

  const abonnementsExpirantBientot = await db
    .select({
      id: abonnements.id,
      clientId: abonnements.clientId,
      clientNom: clients.nom,
      dateFin: abonnements.dateFin,
      statut: abonnements.statut,
    })
    .from(abonnements)
    .innerJoin(clients, eq(clients.id, abonnements.clientId))
    .where(
      and(
        or(eq(abonnements.statut, "actif"), eq(abonnements.statut, "essai")),
        lte(abonnements.dateFin, dansQuinzeJours),
        gte(abonnements.dateFin, maintenant),
      ),
    );

  const deploiementsSilencieux = await db
    .select({
      id: deploiements.id,
      clientId: deploiements.clientId,
      clientNom: clients.nom,
      sousDomaine: deploiements.sousDomaine,
      derniereVerification: deploiements.derniereVerification,
    })
    .from(deploiements)
    .innerJoin(clients, eq(clients.id, deploiements.clientId))
    .where(
      or(
        isNull(deploiements.derniereVerification),
        lt(deploiements.derniereVerification, ilYA48h),
      ),
    );

  const [ticketsOuverts] = await db
    .select({ valeur: count() })
    .from(tickets)
    .where(or(eq(tickets.statut, "ouvert"), eq(tickets.statut, "en_cours")));

  const ilYA24h = new Date(maintenant.getTime() - 24 * 60 * 60 * 1000);
  const [erreursRecentes] = await db
    .select({ valeur: count() })
    .from(erreurs)
    .where(gte(erreurs.horodatage, ilYA24h));

  return (
    <main>
      <h1>Tableau de bord</h1>

      <div className="tableau-de-bord__cartes">
        <div className="carte-chiffre">
          <span className="carte-chiffre__valeur">{nombreClients.valeur}</span>
          <span className="carte-chiffre__libelle">Clients au registre</span>
        </div>
        {PALIERS.map((palier) => (
          <div className="carte-chiffre" key={palier}>
            <span className="carte-chiffre__valeur">
              {totauxParPalier[palier] ?? 0}
            </span>
            <span className="carte-chiffre__libelle">
              Abonnements actifs — {LIBELLE_PALIER[palier]}
            </span>
          </div>
        ))}
        <div className="carte-chiffre">
          <span className="carte-chiffre__valeur">{ticketsOuverts.valeur}</span>
          <span className="carte-chiffre__libelle">
            <Link href="/sav">Tickets SAV ouverts</Link>
          </span>
        </div>
        <div className="carte-chiffre">
          <span className="carte-chiffre__valeur">{erreursRecentes.valeur}</span>
          <span className="carte-chiffre__libelle">
            <Link href="/erreurs">Erreurs (24h)</Link>
          </span>
        </div>
      </div>

      <h2>Alertes</h2>
      {abonnementsExpirantBientot.length === 0 &&
      deploiementsSilencieux.length === 0 ? (
        <p>Aucune alerte en cours.</p>
      ) : (
        <ul className="tableau-de-bord__alertes">
          {abonnementsExpirantBientot.map((ligne) => (
            <li className="alerte alerte--attention" key={`abo-${ligne.id}`}>
              Abonnement{" "}
              <Link href={`/editeur/clients/${ligne.clientId}`}>
                {ligne.clientNom}
              </Link>{" "}
              arrive à échéance le{" "}
              {ligne.dateFin
                ? new Date(ligne.dateFin).toLocaleDateString("fr-FR")
                : "?"}
              .
            </li>
          ))}
          {deploiementsSilencieux.map((ligne) => (
            <li className="alerte alerte--danger" key={`dep-${ligne.id}`}>
              Déploiement{" "}
              <Link href={`/editeur/clients/${ligne.clientId}`}>
                {ligne.clientNom}
              </Link>{" "}
              ({ligne.sousDomaine}) n&apos;a pas répondu depuis{" "}
              {ligne.derniereVerification
                ? new Date(ligne.derniereVerification).toLocaleString("fr-FR")
                : "jamais"}
              .
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
