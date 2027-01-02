import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq, gte, ne } from "drizzle-orm";
import { db } from "@/db";
import { evenements, lieux } from "@/db/schema-metier";
import { portfolioActif } from "@/lib/vitrine-portfolio";
import { langueValide } from "@/lib/traduction";
import BadgeMidasErp from "@/components/badge-midaserp";
import PiedPageLegal from "@/components/pied-page-legal";
import SelecteurLangue from "@/components/selecteur-langue";
import styles from "./evenements.module.css";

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

// Option payante (portfolio vitrine) : événements à venir, publics et
// sans connexion. Jamais les événements annulés ou archivés, jamais les
// champs internes (budget, artistes...). Noms d'événements non traduits
// (souvent des noms propres) : seule la mise en page suit la langue.
export default async function VitrineEvenementsPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  if (!(await portfolioActif())) {
    notFound();
  }

  const langue = langueValide((await searchParams).lang);

  const aujourdhui = new Date().toISOString().slice(0, 10);

  const liste = await db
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
    .orderBy(asc(evenements.date));

  const lienAccueil = langue ? `/vitrine?lang=${langue.toLowerCase()}` : "/vitrine";

  return (
    <main className={styles.page}>
      <div className={styles.langRow}>
        <SelecteurLangue cheminBase="/vitrine/evenements" langueActuelle={langue} />
      </div>

      <header className={styles.hero}>
        <p className={styles.kicker}>Programmation</p>
        <h1 className={styles.title}>Événements à venir</h1>
        <p className={styles.lede}>
          Retrouvez les prochaines dates et préparez votre venue en quelques clics.
        </p>
      </header>

      <section className={styles.section} aria-labelledby="titre-liste-evenements">
        <div className={styles.sectionHead}>
          <h2 id="titre-liste-evenements" className={styles.sectionTitle}>Prochaines dates</h2>
          <p className={styles.sectionMeta}>
            {liste.length > 0
              ? `${liste.length} ${liste.length > 1 ? "événements programmés" : "événement programmé"}`
              : "Aucune date programmée"}
          </p>
        </div>

        {liste.length > 0 ? (
          <ul className={styles.grid}>
            {liste.map((evenement) => (
              <li key={evenement.id}>
                <Link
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
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.emptyState}>Aucune date programmée pour l&apos;instant.</p>
        )}
      </section>

      <footer className={styles.footer}>
        <div className={styles.footerMeta}>
          <BadgeMidasErp />
          <PiedPageLegal />
        </div>
        <div className={styles.footerLinks}>
          <Link href={lienAccueil}>Accueil</Link>
        </div>
      </footer>
    </main>
  );
}
