import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifierJetonSession } from "@/lib/auth";
import { obtenirKpisPilotage } from "./kpis";
import {
  RepartitionStatutsGraphiqueDifferee,
  TresorerieTendanceGraphiqueDifferee,
} from "./graphiques-differees";

export const dynamic = "force-dynamic";

// Arrondi à l'euro : pas de calcul au centime dans l'application (règle du
// projet), les montants saisis ailleurs gardent leurs décimales en base.
function arrondirEuros(valeur: number) {
  return Math.round(valeur);
}

function formaterEuros(valeur: number) {
  return `${arrondirEuros(valeur).toLocaleString("fr-FR")} €`;
}

// Clés ("2026-12") et libellés ("déc. 26") des N derniers mois, du plus
// ancien au plus récent (mois courant inclus).
function derniersMois(nombre: number) {
  const maintenant = new Date();
  return Array.from({ length: nombre }, (_, indexInverse) => {
    const index = nombre - 1 - indexInverse;
    const date = new Date(maintenant.getFullYear(), maintenant.getMonth() - index, 1);
    const cle = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    const libelle = date.toLocaleDateString("fr-FR", { month: "short", year: "2-digit" });
    return { cle, libelle };
  });
}

export default async function PilotagePage() {
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  // Barre de navigation déjà filtrée par MATRICE ("tableauBord"), mais on
  // vérifie aussi ici l'accès direct à l'URL (défense en profondeur, même
  // principe que /erreurs).
  if (
    !session ||
    !["administrateur", "gestionnaire", "pilotage"].includes(session.role)
  ) {
    redirect("/");
  }

  const aujourdhui = new Date().toISOString().slice(0, 10);
  const anneeCourante = new Date().getFullYear();

  // Un seul point d'entrée, qui lance ses agrégations en Promise.all côté
  // SQL (voir ./kpis.ts) : plus de rapatriement des tables entières ici.
  const kpis = await obtenirKpisPilotage(anneeCourante, aujourdhui);

  const {
    evenementsTotal,
    evenementsAVenir,
    evenementsCetteAnnee,
    repartitionStatuts,
    soldeGlobal,
    resultatAnnee,
    soldePrevisionnel,
    paiementsEnAttenteNombre,
    montantPaiementsEnAttente,
    echeancesEnAlerte,
    tendanceTresorerieParMois,
    adherentsTotal,
    adherentsCetteAnnee,
    cotisationsEnAttente,
    montantCotisationsEncaissees,
  } = kpis;

  const tendanceTresorerie = derniersMois(6).map(({ cle, libelle }) => ({
    libelle,
    montant: tendanceTresorerieParMois[cle] ?? 0,
  }));

  return (
    <main>
      <h1>Tableau de bord</h1>
      <p>
        Indicateurs clés de l&apos;association, calculés à partir des données
        de l&apos;ERP. Pour le détail, utilisez les écrans Événements,
        Mouvements, Paiements, Échéances, Budget, Adhérents et Cotisations.
      </p>

      <section className="tableau-bord__section">
        <h2>Événements</h2>
        <div className="tableau-bord__grille">
          <article className="tableau-bord__carte">
            <strong>{evenementsAVenir}</strong>
            <span>Événements à venir</span>
          </article>
          <article className="tableau-bord__carte">
            <strong>{evenementsCetteAnnee}</strong>
            <span>Événements en {anneeCourante}</span>
          </article>
          <article className="tableau-bord__carte">
            <strong>{evenementsTotal}</strong>
            <span>Total événements enregistrés</span>
          </article>
        </div>
        {Object.keys(repartitionStatuts).length > 0 && (
          <div className="tableau-bord__graphique">
            <RepartitionStatutsGraphiqueDifferee repartition={repartitionStatuts} />
            {/* Équivalent texte du graphique, pour la lecture au lecteur d'écran. */}
            <ul className="tableau-bord__repartition">
              {Object.entries(repartitionStatuts).map(([statut, total]) => (
                <li key={statut}>
                  {statut} : {total}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="tableau-bord__section">
        <h2>Trésorerie</h2>
        <div className="tableau-bord__grille">
          <article className="tableau-bord__carte">
            <strong>{formaterEuros(soldeGlobal)}</strong>
            <span>Solde cumulé (tous mouvements)</span>
          </article>
          <article className="tableau-bord__carte">
            <strong>{formaterEuros(resultatAnnee)}</strong>
            <span>Résultat {anneeCourante}</span>
          </article>
          <article className="tableau-bord__carte">
            <strong>{formaterEuros(soldePrevisionnel)}</strong>
            <span>Solde budgété {anneeCourante}</span>
          </article>
          <article className="tableau-bord__carte">
            <strong>{paiementsEnAttenteNombre}</strong>
            <span>
              Paiements artistes en attente ({formaterEuros(montantPaiementsEnAttente)})
            </span>
          </article>
          <article className="tableau-bord__carte">
            <strong>{echeancesEnAlerte}</strong>
            <span>Échéances en alerte</span>
          </article>
        </div>
        {tendanceTresorerie.some((point) => point.montant !== 0) && (
          <div className="tableau-bord__graphique">
            <h3>Résultat net mensuel (6 derniers mois)</h3>
            <TresorerieTendanceGraphiqueDifferee points={tendanceTresorerie} />
          </div>
        )}
      </section>

      <section className="tableau-bord__section">
        <h2>Membres</h2>
        <div className="tableau-bord__grille">
          <article className="tableau-bord__carte">
            <strong>{adherentsTotal}</strong>
            <span>Adhérents enregistrés</span>
          </article>
          <article className="tableau-bord__carte">
            <strong>{adherentsCetteAnnee}</strong>
            <span>Nouvelles adhésions {anneeCourante}</span>
          </article>
          <article className="tableau-bord__carte">
            <strong>{formaterEuros(montantCotisationsEncaissees)}</strong>
            <span>Cotisations encaissées {anneeCourante}</span>
          </article>
          <article className="tableau-bord__carte">
            <strong>{cotisationsEnAttente}</strong>
            <span>Cotisations {anneeCourante} en attente</span>
          </article>
        </div>
      </section>
    </main>
  );
}
