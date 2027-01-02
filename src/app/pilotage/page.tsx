import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/db";
import {
  adherents,
  budget,
  cotisations,
  echeances,
  evenements,
  mouvements,
  paiements,
} from "@/db/schema-metier";
import { verifierJetonSession } from "@/lib/auth";
import { copiloteIaEstActif } from "@/lib/ia/parametres";
import AssistantMidas from "@/components/assistant-midas";
import {
  classeBadgeDiffusion,
  LIBELLES_ETAT_DIFFUSION,
  obtenirAvancementDiffusionPourEvenements,
} from "@/lib/diffusion";
import { obtenirPrevisionnelTresorerie } from "@/lib/previsionnel-tresorerie";
import {
  RepartitionStatutsGraphique,
  TresorerieTendanceGraphique,
} from "./graphiques";

export const dynamic = "force-dynamic";

// Arrondi à l'euro : pas de calcul au centime dans l'application (règle du
// projet), les montants saisis ailleurs gardent leurs décimales en base.
function arrondirEuros(valeur: number) {
  return Math.round(valeur);
}

function formaterEuros(valeur: number) {
  return `${arrondirEuros(valeur).toLocaleString("fr-FR")} €`;
}

function versNombre(valeur: string | number | null): number {
  if (valeur === null) return 0;
  return typeof valeur === "number" ? valeur : Number(valeur) || 0;
}

// Clés ("2026-12") et libellés ("déc. 26") des N derniers mois, du plus
// ancien au plus récent (mois courant inclus).
function derniersMois(nombre: number) {
  const maintenant = new Date();
  return Array.from({ length: nombre }, (_, indexInverse) => {
    const index = nombre - 1 - indexInverse;
    const date = new Date(
      maintenant.getFullYear(),
      maintenant.getMonth() - index,
      1,
    );
    const cle = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    const libelle = date.toLocaleDateString("fr-FR", {
      month: "short",
      year: "2-digit",
    });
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

  const previsionnel = await obtenirPrevisionnelTresorerie();

  const [
    listeEvenements,
    listeMouvements,
    listePaiements,
    listeEcheances,
    listeBudget,
    listeAdherents,
    listeCotisations,
  ] = await Promise.all([
    db
      .select({
        id: evenements.id,
        nom: evenements.nom,
        statut: evenements.statut,
        date: evenements.date,
        archive: evenements.archive,
        communicationForcee: evenements.communicationForcee,
      })
      .from(evenements),
    db
      .select({
        sens: mouvements.sens,
        montant: mouvements.montant,
        date: mouvements.date,
      })
      .from(mouvements),
    db
      .select({
        montantSaisi: paiements.montantSaisi,
        montantCalcule: paiements.montantCalcule,
        dateVersement: paiements.dateVersement,
      })
      .from(paiements),
    db
      .select({
        dateEcheance: echeances.dateEcheance,
        montant: echeances.montant,
        alerte: echeances.alerte,
      })
      .from(echeances),
    db
      .select({
        annee: budget.annee,
        sens: budget.sens,
        montantPrevu: budget.montantPrevu,
      })
      .from(budget),
    db.select({ dateAdhesion: adherents.dateAdhesion }).from(adherents),
    db
      .select({
        annee: cotisations.annee,
        montant: cotisations.montant,
        datePaiement: cotisations.datePaiement,
      })
      .from(cotisations),
  ]);

  // Événements
  const evenementsAVenir = listeEvenements.filter(
    (e) => !e.archive && e.date >= aujourdhui,
  ).length;
  const evenementsCetteAnnee = listeEvenements.filter(
    (e) => e.date.slice(0, 4) === String(anneeCourante),
  ).length;
  const repartitionStatuts = listeEvenements.reduce<Record<string, number>>(
    (acc, e) => {
      acc[e.statut] = (acc[e.statut] ?? 0) + 1;
      return acc;
    },
    {},
  );

  // Diffusion des prochaines dates (fiche technique du 27/12/2026, section
  // 5) : événements non passés, non archivés, non forcés en "N/A". Triés
  // par date croissante, sauf les retards qui remontent en tête (section 6
  // : "Diffusion en retard doit remonter en priorité haute").
  const evenementsNonPasses = listeEvenements
    .filter((e) => !e.archive && e.date >= aujourdhui && !e.communicationForcee)
    .sort((a, b) => a.date.localeCompare(b.date));
  const avancementsDiffusion = await obtenirAvancementDiffusionPourEvenements(
    evenementsNonPasses.map((e) => e.id),
    Object.fromEntries(evenementsNonPasses.map((e) => [e.id, e.date])),
  );
  const lignesDiffusion = evenementsNonPasses
    .map((e) => ({ evenement: e, avancement: avancementsDiffusion[e.id] }))
    .filter((l) => l.avancement)
    .sort((a, b) => {
      if (a.avancement!.enRetard !== b.avancement!.enRetard) {
        return a.avancement!.enRetard ? -1 : 1;
      }
      return a.evenement.date.localeCompare(b.evenement.date);
    });
  const diffusionComptes = {
    completes: lignesDiffusion.filter((l) => l.avancement!.etat === "complete")
      .length,
    enCours: lignesDiffusion.filter(
      (l) =>
        l.avancement!.etat === "en_cours" ||
        l.avancement!.etat === "a_commencer",
    ).length,
    enRetard: lignesDiffusion.filter((l) => l.avancement!.enRetard).length,
  };

  // Trésorerie
  const soldeGlobal = listeMouvements.reduce((acc, m) => {
    const montant = versNombre(m.montant);
    return acc + (m.sens === "entree" ? montant : -montant);
  }, 0);
  const resultatAnnee = listeMouvements
    .filter((m) => m.date.slice(0, 4) === String(anneeCourante))
    .reduce((acc, m) => {
      const montant = versNombre(m.montant);
      return acc + (m.sens === "entree" ? montant : -montant);
    }, 0);
  const paiementsEnAttente = listePaiements.filter((p) => !p.dateVersement);
  const montantPaiementsEnAttente = paiementsEnAttente.reduce(
    (acc, p) => acc + versNombre(p.montantCalcule ?? p.montantSaisi),
    0,
  );
  const echeancesEnAlerte = listeEcheances.filter((e) => e.alerte).length;
  const budgetAnnee = listeBudget.filter((b) => b.annee === anneeCourante);
  const soldePrevisionnel = budgetAnnee.reduce((acc, b) => {
    const montant = versNombre(b.montantPrevu);
    return acc + (b.sens === "entree" ? montant : -montant);
  }, 0);
  const sommesParMois = listeMouvements.reduce<Record<string, number>>(
    (acc, m) => {
      const cle = m.date.slice(0, 7);
      const montant = versNombre(m.montant);
      acc[cle] = (acc[cle] ?? 0) + (m.sens === "entree" ? montant : -montant);
      return acc;
    },
    {},
  );
  const tendanceTresorerie = derniersMois(6).map(({ cle, libelle }) => ({
    libelle,
    montant: sommesParMois[cle] ?? 0,
  }));

  // Membres
  const adherentsCetteAnnee = listeAdherents.filter(
    (a) => a.dateAdhesion.slice(0, 4) === String(anneeCourante),
  ).length;
  const cotisationsAnnee = listeCotisations.filter(
    (c) => c.annee === anneeCourante,
  );
  const cotisationsEncaissees = cotisationsAnnee.filter((c) => c.datePaiement);
  const montantCotisationsEncaissees = cotisationsEncaissees.reduce(
    (acc, c) => acc + versNombre(c.montant),
    0,
  );
  const cotisationsEnAttente =
    cotisationsAnnee.length - cotisationsEncaissees.length;
  const copiloteActif = await copiloteIaEstActif();

  return (
    <main>
      <h1>Tableau de bord</h1>
      <p>
        Indicateurs clés de l&apos;association, calculés à partir des données de
        l&apos;ERP. Pour le détail, utilisez les écrans Événements, Mouvements,
        Paiements, Échéances, Budget, Adhérents et Cotisations.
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
            <strong>{listeEvenements.length}</strong>
            <span>Total événements enregistrés</span>
          </article>
        </div>
        {Object.keys(repartitionStatuts).length > 0 ? (
          <div className="tableau-bord__graphique">
            <RepartitionStatutsGraphique repartition={repartitionStatuts} />
            {/* Équivalent texte du graphique, pour la lecture au lecteur d'écran. */}
            <ul className="tableau-bord__repartition">
              {Object.entries(repartitionStatuts).map(([statut, total]) => (
                <li key={statut}>
                  {statut} : {total}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p>Aucun événement pour le moment.</p>
        )}
      </section>

      <section className="tableau-bord__section">
        <h2>Diffusion des prochaines dates</h2>
        <div className="tableau-bord__grille">
          <article className="tableau-bord__carte">
            <strong>{diffusionComptes.completes}</strong>
            <span>Dates complètes</span>
          </article>
          <article className="tableau-bord__carte">
            <strong>{diffusionComptes.enCours}</strong>
            <span>Dates en cours</span>
          </article>
          <article className="tableau-bord__carte">
            <strong>{diffusionComptes.enRetard}</strong>
            <span>Dates en retard</span>
          </article>
        </div>
        <p>
          <Link href="/evenements?diffusion=retard">Voir les retards</Link>
        </p>
        {lignesDiffusion.length > 0 ? (
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Événement</th>
                <th>Diffusion</th>
                <th>État</th>
                <th>J-restants</th>
              </tr>
            </thead>
            <tbody>
              {lignesDiffusion.map(({ evenement, avancement }) => (
                <tr key={evenement.id}>
                  <td>{evenement.date}</td>
                  <td>
                    <Link href={`/evenements/${evenement.id}`}>
                      {evenement.nom}
                    </Link>
                  </td>
                  <td>
                    <Link
                      href={`/evenements/${evenement.id}`}
                      className={classeBadgeDiffusion(avancement!.etat)}
                    >
                      {avancement!.avancement}
                    </Link>
                  </td>
                  <td>{LIBELLES_ETAT_DIFFUSION[avancement!.etat]}</td>
                  <td>{avancement!.jRestants}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>Aucun événement à venir.</p>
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
            <strong>{paiementsEnAttente.length}</strong>
            <span>
              Paiements artistes en attente (
              {formaterEuros(montantPaiementsEnAttente)})
            </span>
          </article>
          <article className="tableau-bord__carte">
            <strong>{echeancesEnAlerte}</strong>
            <span>Échéances en alerte</span>
          </article>
        </div>
        {tendanceTresorerie.some((point) => point.montant !== 0) ? (
          <div className="tableau-bord__graphique">
            <h3>Résultat net mensuel (6 derniers mois)</h3>
            <TresorerieTendanceGraphique points={tendanceTresorerie} />
          </div>
        ) : (
          <p>Aucune donnée sur la période.</p>
        )}
      </section>

      <section className="tableau-bord__section">
        <h2>Prévisionnel de trésorerie</h2>
        <p>
          Projeté à partir des échéances actives (voir{" "}
          <a href="/echeances">Échéances</a>, charges récurrentes incluses).
          Jauge de réserve réglable dans{" "}
          <a href="/parametres-financiers">Paramètres financiers</a>.
        </p>
        <div className="tableau-bord__grille">
          <article className="tableau-bord__carte">
            <strong>{formaterEuros(previsionnel.soldeActuel)}</strong>
            <span>Solde actuel</span>
          </article>
          {previsionnel.points.map((point) => (
            <article className="tableau-bord__carte" key={point.horizonJours}>
              <strong>{formaterEuros(point.soldeProjete)}</strong>
              <span>
                Solde projeté à {point.horizonJours} jours (au{" "}
                {new Date(point.dateLimite).toLocaleDateString("fr-FR")}) :{" "}
                {formaterEuros(point.entrees)} entrées,{" "}
                {formaterEuros(point.sorties)} sorties
              </span>
            </article>
          ))}
          <article className="tableau-bord__carte">
            <strong>
              {formaterEuros(previsionnel.jaugeReserve.reserveTotale)}
            </strong>
            <span>
              Réserve URSSAF/TVA à provisionner (profil{" "}
              {previsionnel.jaugeReserve.profilOrganisation.replace("_", "-")})
            </span>
          </article>
        </div>
        {previsionnel.jaugeReserve.tauxReserveUrssaf === null &&
          previsionnel.jaugeReserve.tauxReserveTva === null && (
            <p role="alert">
              Taux de réserve non configurés : la jauge reste à 0 € tant
              qu&apos;ils ne sont pas saisis dans{" "}
              <a href="/parametres-financiers">Paramètres financiers</a>.
            </p>
          )}
      </section>

      <section className="tableau-bord__section">
        <h2>Membres</h2>
        <div className="tableau-bord__grille">
          <article className="tableau-bord__carte">
            <strong>{listeAdherents.length}</strong>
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

      {copiloteActif && <AssistantMidas />}
    </main>
  );
}
