import Link from "next/link";
import { and, asc, desc, eq, gte, inArray, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  evenements,
  lieux,
  pagesPubliques,
  pagesPubliquesTraductions,
  vitrineInformations,
  vitrineInformationsTraductions,
} from "@/db/schema-metier";
import BadgeMidasErp from "@/components/badge-midaserp";
import PiedPageLegal from "@/components/pied-page-legal";
import SelecteurLangue from "@/components/selecteur-langue";
import { estExpiree } from "@/lib/expiration-pages";
import { portfolioActif } from "@/lib/vitrine-portfolio";
import { langueValide } from "@/lib/traduction";
import styles from "./landing.module.css";

export const dynamic = "force-dynamic";

function formatDateCourte(date: string): string {
  const d = new Date(`${date}T00:00:00`);
  if (Number.isNaN(d.getTime())) return date;
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

function formatDateLongue(date: string): string {
  const d = new Date(`${date}T00:00:00`);
  if (Number.isNaN(d.getTime())) return date;
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
}

// Vitrine publique (landing creative) : donnees reelles, sans connexion.
// Le portfolio (option payante registre) conditionne les sections evenements/infos.
export default async function VitrinePage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  const langue = langueValide((await searchParams).lang);
  const portfolio = await portfolioActif();
  const aujourdhui = new Date().toISOString().slice(0, 10);

  const actualitesBrutes = await db
    .select({
      id: pagesPubliques.id,
      titre: pagesPubliques.titre,
      date: pagesPubliques.date,
      expireLe: pagesPubliques.expireLe,
    })
    .from(pagesPubliques)
    .where(eq(pagesPubliques.publie, true))
    .orderBy(desc(pagesPubliques.date));

  const actualites = actualitesBrutes.filter((page) => !estExpiree(page.expireLe));

  const traductions = langue && actualites.length > 0
    ? await db
        .select({ pagePubliqueId: pagesPubliquesTraductions.pagePubliqueId, titre: pagesPubliquesTraductions.titre })
        .from(pagesPubliquesTraductions)
        .where(
          and(
            inArray(
              pagesPubliquesTraductions.pagePubliqueId,
              actualites.map((page) => page.id),
            ),
            eq(pagesPubliquesTraductions.langue, langue),
          ),
        )
    : [];
  const titresTraduits = new Map(traductions.map((t) => [t.pagePubliqueId, t.titre]));

  const evenementsAVenir = portfolio
    ? await db
        .select({
          id: evenements.id,
          nom: evenements.nom,
          date: evenements.date,
          lieuNom: lieux.nom,
          lieuVille: lieux.ville,
        })
        .from(evenements)
        .leftJoin(lieux, eq(evenements.lieuId, lieux.id))
        .where(
          and(
            eq(evenements.archive, false),
            ne(evenements.statut, "annule"),
            gte(evenements.date, aujourdhui),
          ),
        )
        .orderBy(asc(evenements.date))
        .limit(12)
    : [];

  const informationsRow = portfolio
    ? (await db.select().from(vitrineInformations).limit(1))[0]
    : undefined;

  const traductionInfos =
    langue && informationsRow
      ? (
          await db
            .select({ texte: vitrineInformationsTraductions.texte, horaires: vitrineInformationsTraductions.horaires })
            .from(vitrineInformationsTraductions)
            .where(
              and(
                eq(vitrineInformationsTraductions.vitrineInformationsId, informationsRow.id),
                eq(vitrineInformationsTraductions.langue, langue),
              ),
            )
            .limit(1)
        )[0]
      : undefined;

  const infoTexte = traductionInfos?.texte ?? informationsRow?.texte ?? null;
  const infoHoraires = traductionInfos?.horaires ?? informationsRow?.horaires ?? null;

  const nbLieuxResult = portfolio
    ? await db.select({ valeur: sql<number>`cast(count(*) as int)` }).from(lieux)
    : [];
  const nbLieux = nbLieuxResult[0]?.valeur ?? 0;

  const lienEvenements = langue ? `/vitrine/evenements?lang=${langue.toLowerCase()}` : "/vitrine/evenements";
  const lienInformations = langue ? `/vitrine/informations?lang=${langue.toLowerCase()}` : "/vitrine/informations";

  return (
    <main className={styles.page}>
      <div className={styles.langRow}>
        <SelecteurLangue cheminBase="/vitrine" langueActuelle={langue} />
      </div>

      <section className={styles.hero} aria-labelledby="hero-titre">
        <div className={styles.heroCopy}>
          <p className={styles.kicker}>Spectacle vivant</p>
          <h1 id="hero-titre" className={styles.heroTitle}>
            La scène
            <br />
            reprend vie
          </h1>
          <p className={styles.lede}>
            Retrouvez la programmation, les actualités et les informations pratiques.
            Réservez votre place pour les prochains événements.
          </p>
          <div className={styles.heroCtas}>
            {portfolio ? (
              <Link href={lienEvenements} className="btn-primary cut-xs">
                Voir les événements
              </Link>
            ) : (
              <a href="#actualites" className="btn-primary cut-xs">
                Voir les actualités
              </a>
            )}
            {portfolio ? (
              <Link href={lienInformations} className="btn-ghost cut-xs">
                En savoir plus
              </Link>
            ) : (
              <a href="#actualites" className="btn-ghost cut-xs">
                En savoir plus
              </a>
            )}
          </div>
        </div>

        <div className={styles.heroVisual} aria-hidden="true">
          <div className={`${styles.glowRing} anim-pulse`} />
          <div className={styles.orbitRing} />
          <div className={`${styles.glassBadge} halo anim-float`}>
            <div className={styles.glassBadgeInner} />
            <div className={styles.badgeLabel}>
              <span className={styles.badgeName}>MIDAS</span>
              <span className={styles.badgeSub}>VITRINE</span>
            </div>
          </div>
          <div className={styles.orbitDot} />
        </div>
      </section>

      {portfolio && (
        <section className={styles.section} aria-labelledby="titre-evenements">
          <div className={styles.sectionHead}>
            <h2 id="titre-evenements" className={styles.sectionTitle}>Prochains événements</h2>
            <Link href={lienEvenements} className={styles.sectionLink}>
              Voir tout le programme
            </Link>
          </div>

          {evenementsAVenir.length > 0 ? (
            <div
              className={styles.eventsTrack}
              tabIndex={0}
              aria-label="Liste des prochains événements, défilement horizontal"
            >
              {evenementsAVenir.map((evenement) => (
                <Link
                  key={evenement.id}
                  href={
                    langue
                      ? `/vitrine/evenements/${evenement.id}?lang=${langue.toLowerCase()}`
                      : `/vitrine/evenements/${evenement.id}`
                  }
                  className={`${styles.eventCard} cut-br`}
                >
                  <div className={styles.eventBar} />
                  <div className={styles.eventBody}>
                    <p className={styles.eventDate}>{formatDateCourte(evenement.date)}</p>
                    <p className={styles.eventTitle}>{evenement.nom}</p>
                    <p className={styles.eventMeta}>
                      {evenement.lieuNom
                        ? `${evenement.lieuNom}${evenement.lieuVille ? ` · ${evenement.lieuVille}` : ""}`
                        : "Lieu à confirmer"}
                      {" · "}
                      {formatDateLongue(evenement.date)}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <p className={styles.emptyState}>
              Aucune date programmée pour l&apos;instant. Revenez bientôt pour découvrir les prochains événements.
            </p>
          )}
        </section>
      )}

      <section className={styles.section} aria-labelledby="titre-presentation" style={{ paddingTop: portfolio ? 0 : undefined }}>
        <div className={styles.featureSection}>
          <div className={styles.featVisual} aria-hidden="true">
            <div className={`${styles.featGlow} anim-pulse`} />
            <div className={styles.featRing} />
            <div className={styles.featDisc}>
              <div className={styles.featStatNum}>
                {portfolio ? evenementsAVenir.length : actualites.length}
              </div>
              <div className={styles.featStatLbl}>
                {portfolio
                  ? (evenementsAVenir.length > 1 ? "événements à venir programmés" : "événement à venir programmé")
                  : (actualites.length > 1 ? "actualités publiées en ce moment" : "actualité publiée en ce moment")}
              </div>
            </div>
          </div>

          <div>
            <p className={styles.kickerSmall}>En direct</p>
            <h2 id="titre-presentation" className={styles.featureTitle}>
              Une programmation vivante, au plus près du public
            </h2>
            <ul className={styles.featList}>
              <li>
                <span className={styles.featIdx} aria-hidden="true">01</span>
                <div>
                  <p className={styles.featItemTitle}>Programmation à jour</p>
                  <p className={styles.featItemText}>
                    Les dates et actualités affichées ici proviennent directement de la programmation réelle.
                  </p>
                </div>
              </li>
              <li>
                <span className={styles.featIdx} aria-hidden="true">02</span>
                <div>
                  <p className={styles.featItemTitle}>Informations pratiques</p>
                  <p className={styles.featItemText}>
                    Lieu, horaires et contacts sont réunis pour préparer votre venue en toute simplicité.
                  </p>
                </div>
              </li>
              <li>
                <span className={styles.featIdx} aria-hidden="true">03</span>
                <div>
                  <p className={styles.featItemTitle}>Accès direct</p>
                  <p className={styles.featItemText}>
                    Chaque événement dispose d&apos;une page dédiée pour consulter les détails avant de réserver.
                  </p>
                </div>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {portfolio && (
        <div className={styles.kpiBand} aria-label="Indicateurs">
          <div className={styles.kpiCard}>
            <p className={styles.kpiValue}>{evenementsAVenir.length}</p>
            <p className={styles.kpiLabel}>Événements à venir</p>
            <p className={styles.kpiNote}>Donnée réelle issue de la programmation publiée.</p>
          </div>
          <div className={styles.kpiCard}>
            <p className={styles.kpiValue}>{actualites.length}</p>
            <p className={styles.kpiLabel}>Actualités publiées</p>
            <p className={styles.kpiNote}>Actualités visibles actuellement sur la vitrine.</p>
          </div>
          <div className={styles.kpiCard}>
            <p className={styles.kpiValue}>{nbLieux}</p>
            <p className={styles.kpiLabel}>{nbLieux > 1 ? "Lieux référencés" : "Lieu référencé"}</p>
            <p className={styles.kpiNote}>Donnée réelle issue des lieux enregistrés.</p>
          </div>
        </div>
      )}

      <section className={styles.ctaBand} aria-labelledby="titre-cta">
        <div className={`${styles.ctaBandHalo} anim-pulse`} aria-hidden="true" />
        <h2 id="titre-cta" className={styles.ctaTitle}>
          {portfolio
            ? "Réservez votre place avant que l'événement n'affiche complet."
            : "Suivez les actualités et préparez votre prochaine venue."}
        </h2>
        <div className={styles.ctaActions}>
          {portfolio ? (
            <Link href={lienEvenements} className="btn-primary cut-xs">
              Voir les événements
            </Link>
          ) : (
            <a href="#actualites" className="btn-primary cut-xs">
              Voir les actualités
            </a>
          )}
        </div>
      </section>

      {portfolio && (
        <section className={styles.infoGrid} aria-labelledby="titre-infos">
          <div className={styles.infoPanel}>
            <p className={styles.infoPanelLabel}>Informations pratiques</p>
            <h2 id="titre-infos" className={styles.infoPanelTitle}>Venir &amp; nous suivre</h2>
          </div>
          <div className={styles.infoText}>
            <div className={styles.infoBlock}>
              <h3 className={styles.infoBlockTitle}>Le lieu</h3>
              {informationsRow?.adresse || infoHoraires ? (
                <ul className={styles.infoList}>
                  {informationsRow?.adresse && (
                    <li><strong>Adresse :</strong> {informationsRow.adresse}</li>
                  )}
                  {infoHoraires && (
                    <li><strong>Horaires :</strong> {infoHoraires}</li>
                  )}
                  {informationsRow?.telephone && (
                    <li><strong>Téléphone :</strong> {informationsRow.telephone}</li>
                  )}
                  {informationsRow?.email && (
                    <li><strong>E-mail :</strong> {informationsRow.email}</li>
                  )}
                </ul>
              ) : (
                <p>Les informations pratiques seront publiées prochainement.</p>
              )}
            </div>
            <div className={styles.infoBlock}>
              <h3 className={styles.infoBlockTitle}>En savoir plus</h3>
              {infoTexte ? (
                <p>{extraireApercu(infoTexte)}</p>
              ) : (
                <p>Consultez la page informations pour tous les détails utiles.</p>
              )}
              <p style={{ marginTop: 10 }}>
                <Link href={lienInformations} className={styles.infoLink}>
                  Voir toutes les informations
                </Link>
              </p>
            </div>
          </div>
        </section>
      )}

      <section className={styles.section} id="actualites" aria-labelledby="titre-actualites">
        <div className={styles.sectionHead}>
          <h2 id="titre-actualites" className={styles.sectionTitle}>Actualités</h2>
          {portfolio && (
            <Link href={lienEvenements} className={styles.sectionLink}>
              Voir les événements
            </Link>
          )}
        </div>

        {actualites.length > 0 ? (
          <ul className={styles.infoList} style={{ gap: 12 }}>
            {actualites.map((page) => (
              <li key={page.id} style={{ padding: "10px 0", borderBottom: "1px solid var(--glass-border)" }}>
                <Link
                  href={langue ? `/vitrine/${page.id}?lang=${langue.toLowerCase()}` : `/vitrine/${page.id}`}
                  className={styles.infoLink}
                >
                  {titresTraduits.get(page.id) ?? page.titre}
                </Link>
                {page.date && <span style={{ color: "var(--ink-faint)" }}> — {formatDateLongue(page.date)}</span>}
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.emptyState}>Aucune actualité pour l&apos;instant.</p>
        )}
      </section>

      <footer className={styles.footer}>
        <div className={styles.footerMeta}>
          {/* Logo marque (V4.5-B PG-01) — sobre, footer. */}
          <img
            src="/brand/logo-midas-vert.png"
            alt="Logo MIDAS ERP"
            width={36}
            height={36}
            style={{ display: "block", width: 36, height: 36, objectFit: "contain", flex: "none" }}
          />
          <BadgeMidasErp />
          <PiedPageLegal />
        </div>
        <div className={styles.footerLinks}>
          {portfolio && <Link href={lienEvenements}>Événements</Link>}
          {portfolio && <Link href={lienInformations}>Informations</Link>}
        </div>
      </footer>
    </main>
  );
}

function extraireApercu(texte: string): string {
  const brut = texte
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
  if (brut.length <= 180) return brut;
  return `${brut.slice(0, 177).trimEnd()}...`;
}
