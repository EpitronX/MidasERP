import Link from "next/link";
import { cookies } from "next/headers";
import { and, count, eq, gte, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { auditLog } from "@/db/schema-audit";
import { billets, evenements, pagesPubliques } from "@/db/schema-metier";
import { verifierJetonSession } from "@/lib/auth";
import { estAutorise, type Role } from "@/lib/autorisation";
import { calculerPremierPas } from "@/lib/premier-pas";
import { KpiCard, Panel } from "@/components/ui";
import CompteurKpi from "./compteur-kpi";
import PremierPas from "./premier-pas";
import styles from "./dashboard.module.css";

export const dynamic = "force-dynamic";

type Cta = { href: string; libelle: string; description: string };

function construireCtas(role: Role | null): Cta[] {
  if (role === "artiste") {
    return [
      {
        href: "/mes-evenements",
        libelle: "Mes dates",
        description: "Consulter vos prochaines dates et informations pratiques.",
      },
      {
        href: "/mes-paiements",
        libelle: "Mes paiements",
        description: "Suivre vos cachets et paiements.",
      },
      {
        href: "/mes-documents",
        libelle: "Mes documents",
        description: "Retrouver vos contrats et documents partagés.",
      },
      { href: "/vitrine", libelle: "Voir la vitrine", description: "Ouvrir la vitrine publique." },
    ];
  }

  if (!role) {
    return [
      {
        href: "/evenements/nouveau",
        libelle: "Créer un événement",
        description: "Démarrer avec votre premier événement.",
      },
      { href: "/billets", libelle: "Gérer les billets", description: "Enregistrer les billets." },
      { href: "/vitrine", libelle: "Voir la vitrine", description: "Vérifier l'affichage public." },
      {
        href: "/parametres-vitrine",
        libelle: "Paramètres vitrine",
        description: "Configurer les informations publiques.",
      },
    ];
  }

  const ctas: Cta[] = [];

  if (estAutorise(role, "evenements", "ecriture")) {
    ctas.push({
      href: "/evenements/nouveau",
      libelle: "Créer un événement",
      description: "Démarrer avec votre premier événement (nom + date).",
    });
  } else if (estAutorise(role, "evenements", "lecture")) {
    ctas.push({
      href: "/evenements",
      libelle: "Voir les événements",
      description: "Consulter les événements programmés.",
    });
  }

  if (estAutorise(role, "billets", "lecture")) {
    ctas.push({
      href: "/billets",
      libelle: "Gérer les billets",
      description: "Enregistrer ou suivre les billets de vos événements.",
    });
  }

  ctas.push({
    href: "/vitrine",
    libelle: "Voir la vitrine",
    description: "Vérifier ce que le public voit.",
  });

  if (estAutorise(role, "tableauBord", "lecture")) {
    ctas.push({
      href: "/pilotage",
      libelle: "Tableau de bord",
      description: "Suivre les indicateurs clés de l'activité.",
    });
  }

  if (estAutorise(role, "vitrineInformations", "lecture")) {
    ctas.push({
      href: "/parametres-vitrine",
      libelle: "Paramètres vitrine",
      description: "Configurer les informations affichées au public.",
    });
  }

  return ctas.slice(0, 5);
}

type KpiDashboard = {
  label: string;
  value: string;
  serie?: number[];
  serieLabel?: string;
};

function serieBilletsParPeriode(
  datesBillets: Date[],
  maintenant: Date,
  nbPeriodes = 5,
  joursParPeriode = 6,
): number[] {
  const fin = maintenant.getTime();
  const totalMs = nbPeriodes * joursParPeriode * 24 * 60 * 60 * 1000;
  const debut = fin - totalMs;
  const buckets = Array.from({ length: nbPeriodes }, () => 0);
  for (const dateAchat of datesBillets) {
    const t = dateAchat.getTime();
    if (t < debut || t > fin) continue;
    const idx = Math.min(
      nbPeriodes - 1,
      Math.floor((t - debut) / (joursParPeriode * 24 * 60 * 60 * 1000)),
    );
    buckets[idx] += 1;
  }
  return buckets;
}

async function chargerKpis(role: Role): Promise<KpiDashboard[]> {
  const maintenant = new Date();
  const aujourdhui = maintenant.toISOString().slice(0, 10);
  const seuil30j = new Date(maintenant.getTime() - 30 * 24 * 60 * 60 * 1000);
  const kpis: KpiDashboard[] = [];

  if (estAutorise(role, "evenements", "lecture")) {
    const [row] = await db
      .select({ valeur: count() })
      .from(evenements)
      .where(
        and(
          eq(evenements.archive, false),
          ne(evenements.statut, "annule"),
          gte(evenements.date, aujourdhui),
        ),
      );
    kpis.push({
      label: "Événements à venir",
      value: String(row?.valeur ?? 0),
    });
  }

  if (estAutorise(role, "billets", "lecture")) {
    const billets30j = await db
      .select({ dateAchat: billets.dateAchat })
      .from(billets)
      .where(gte(billets.dateAchat, seuil30j))
      .limit(5000);
    const serie = serieBilletsParPeriode(
      billets30j.map((b) => b.dateAchat),
      maintenant,
    );
    const aUneSerieReelle = serie.some((v) => v > 0);
    kpis.push({
      label: "Billets émis (30 j)",
      value: String(billets30j.length),
      ...(aUneSerieReelle
        ? { serie, serieLabel: "Billets émis par période sur les 30 derniers jours" }
        : {}),
    });
  }

  if (estAutorise(role, "tableauBord", "lecture")) {
    const lignesActivite = await db
      .select({ utilisateurId: auditLog.utilisateurId })
      .from(auditLog)
      .where(gte(auditLog.horodatage, seuil30j))
      .limit(20000);
    const utilisateursActifs30j = new Set(
      lignesActivite.map((l) => l.utilisateurId).filter(Boolean),
    ).size;
    kpis.push({
      label: "Utilisateurs actifs (30 j)",
      value: String(utilisateursActifs30j),
    });
  }

  if (estAutorise(role, "pagesPubliques", "lecture")) {
    const [row] = await db
      .select({ valeur: count() })
      .from(pagesPubliques)
      .where(eq(pagesPubliques.publie, true));
    kpis.push({
      label: "Pages publiques publiées",
      value: String(row?.valeur ?? 0),
    });
  }

  return kpis.slice(0, 4);
}

async function chargerDonneesPremierPas() {
  const [rowEvenements, rowBillets, rowPages, rowVentes] = await Promise.all([
    db
      .select({ valeur: count() })
      .from(evenements)
      .where(and(eq(evenements.archive, false), ne(evenements.statut, "annule"))),
    db.select({ valeur: count() }).from(billets),
    db
      .select({ valeur: count() })
      .from(pagesPubliques)
      .where(eq(pagesPubliques.publie, true)),
    db
      .select({ valeur: count() })
      .from(billets)
      .where(and(eq(billets.statut, "confirme"), sql`${billets.prix} > 0`)),
  ]);

  return calculerPremierPas({
    nombreEvenementsActifs: rowEvenements[0]?.valeur ?? 0,
    nombreBillets: rowBillets[0]?.valeur ?? 0,
    nombrePagesPubliquesPubliees: rowPages[0]?.valeur ?? 0,
    nombreVentesBillets: rowVentes[0]?.valeur ?? 0,
  });
}

export default async function HomePage() {
  const magasinCookies = await cookies();
  const session = verifierJetonSession(magasinCookies.get("session")?.value ?? "");
  const role = (session?.role as Role | undefined) ?? null;
  const ctas = construireCtas(role);

  // Artiste / non connecté : pas de KPI globaux sensibles (deny-by-default).
  const afficherKpis = role !== null && role !== "artiste";
  const kpis = afficherKpis ? await chargerKpis(role) : [];

  // Onboarding « Premier pas » : réservé admin/gestionnaire (rôles qui créent des événements).
  // Artiste : parcours /mes-* dédié. Pilotage/éditeur : hors périmètre opérationnel.
  const afficherOnboarding =
    role !== null && estAutorise(role, "evenements", "ecriture");
  const premierPas = afficherOnboarding ? await chargerDonneesPremierPas() : null;

  return (
    <main>
      <h1>MIDAS ERP</h1>
      <p className={styles.intro}>
        Plateforme de gestion pour MIDAS (spectacle vivant, Strasbourg).
        Utilisez le menu ci-dessus pour accéder aux événements, lieux,
        artistes, contacts, billets et à la gestion financière.
      </p>

      {kpis.length > 0 ? (
        <section className={styles.sectionDashboard} aria-labelledby="tableau-de-bord">
          <Panel
            cut
            header={
              <h2 id="tableau-de-bord" style={{ margin: 0, fontSize: "1rem", fontWeight: 700, color: "var(--couleur-texte)" }}>
                Tableau de bord
              </h2>
            }
          >
            <p className={styles.noteDonnees}>
              Indicateurs calculés sur les données réelles de votre espace (fenêtre 30 jours pour l&apos;activité).
            </p>
            <div className={styles.grilleKpi}>
              {kpis.map((kpi) => (
                <KpiCard
                  key={kpi.label}
                  label={kpi.label}
                  value={<CompteurKpi valeur={kpi.value} />}
                  serie={kpi.serie}
                  serieLabel={kpi.serieLabel}
                />
              ))}
            </div>
          </Panel>
        </section>
      ) : null}

      {premierPas ? (
        <section className={styles.sectionDashboard} aria-labelledby="premier-pas-section">
          <Panel cut>
            <PremierPas resultat={premierPas} />
          </Panel>
        </section>
      ) : null}

      <section className={styles.sectionProchainesEtapes} aria-labelledby="prochaines-etapes">
        <Panel
          cut
          header={
            <h2 id="prochaines-etapes" style={{ margin: 0, fontSize: "1rem", fontWeight: 700, color: "var(--couleur-texte)" }}>
              Prochaines étapes
            </h2>
          }
        >
          <p>
            Pour démarrer rapidement, suivez ce parcours d&apos;activation :
          </p>
          <ol className={styles.listeEtapes}>
            <li>
              <strong>Créer un événement</strong> — renseignez le nom et la date.
            </li>
            <li>
              <strong>Ajouter un billet</strong> — enregistrez une première place vendue ou invitée.
            </li>
            <li>
              <strong>Vérifier la vitrine</strong> — confirmez que l&apos;événement est visible publiquement.
            </li>
          </ol>

          <h3>Actions rapides</h3>
          <ul className={styles.actionsRapides}>
            {ctas.map((cta) => (
              <li key={cta.href}>
                <Link className={styles.actionRapideLien} href={cta.href}>{cta.libelle}</Link>
                <span className={styles.actionRapideDescription}> — {cta.description}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </section>
    </main>
  );
}
