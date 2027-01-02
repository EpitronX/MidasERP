import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { vitrineInformations, vitrineInformationsTraductions } from "@/db/schema-metier";
import { portfolioActif } from "@/lib/vitrine-portfolio";
import { rendreTexteRiche } from "@/lib/texte-riche";
import { langueValide } from "@/lib/traduction";
import BadgeMidasErp from "@/components/badge-midaserp";
import PiedPageLegal from "@/components/pied-page-legal";
import SelecteurLangue from "@/components/selecteur-langue";
import styles from "./informations.module.css";

export const dynamic = "force-dynamic";

// Option payante (portfolio vitrine) : informations générales, publiques
// et sans connexion.
export default async function VitrineInformationsPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  if (!(await portfolioActif())) {
    notFound();
  }

  const langue = langueValide((await searchParams).lang);

  const [informations] = await db.select().from(vitrineInformations).limit(1);

  const traduction =
    langue && informations
      ? (
          await db
            .select({ texte: vitrineInformationsTraductions.texte, horaires: vitrineInformationsTraductions.horaires })
            .from(vitrineInformationsTraductions)
            .where(
              and(
                eq(vitrineInformationsTraductions.vitrineInformationsId, informations.id),
                eq(vitrineInformationsTraductions.langue, langue),
              ),
            )
            .limit(1)
        )[0]
      : undefined;

  const texte = traduction?.texte ?? informations?.texte;
  const horaires = traduction?.horaires ?? informations?.horaires;
  const aInfosPratiques = Boolean(
    informations?.adresse || informations?.telephone || informations?.email || horaires,
  );
  const lienAccueil = langue ? `/vitrine?lang=${langue.toLowerCase()}` : "/vitrine";
  const lienEvenements = langue ? `/vitrine/evenements?lang=${langue.toLowerCase()}` : "/vitrine/evenements";

  return (
    <main className={styles.page}>
      <div className={styles.langRow}>
        <SelecteurLangue cheminBase="/vitrine/informations" langueActuelle={langue} />
      </div>

      <header className={styles.hero}>
        <p className={styles.kicker}>Informations pratiques</p>
        <h1 className={styles.title}>Informations</h1>
        <p className={styles.lede}>
          Retrouvez les informations utiles pour préparer votre venue et nous contacter.
        </p>
      </header>

      <section className={styles.section} aria-label="Informations pratiques">
        {texte || aInfosPratiques ? (
          <div className={styles.grid}>
            <div className={`${styles.panel} ${styles.panelAccent}`}>
              <p className={styles.panelLabel}>Le lieu</p>
              <h2 className={styles.panelTitle}>Venir &amp; nous contacter</h2>
              {aInfosPratiques ? (
                <ul className={styles.infoList}>
                  {informations?.adresse && (
                    <li><strong>Adresse :</strong> {informations.adresse}</li>
                  )}
                  {informations?.telephone && (
                    <li><strong>Téléphone :</strong> {informations.telephone}</li>
                  )}
                  {informations?.email && (
                    <li><strong>E-mail :</strong> {informations.email}</li>
                  )}
                  {horaires && <li><strong>Horaires :</strong> {horaires}</li>}
                </ul>
              ) : (
                <p className={styles.emptyState}>Les coordonnées seront publiées prochainement.</p>
              )}
            </div>

            <div className={styles.panel}>
              <p className={styles.panelLabel}>À savoir</p>
              <h2 className={styles.panelTitle}>Informations utiles</h2>
              {texte ? (
                <div
                  className={styles.richText}
                  dangerouslySetInnerHTML={{ __html: rendreTexteRiche(texte) }}
                />
              ) : (
                <p className={styles.emptyState}>Les informations complémentaires seront publiées prochainement.</p>
              )}
            </div>
          </div>
        ) : (
          <p className={styles.emptyState}>Les informations pratiques seront publiées prochainement.</p>
        )}
      </section>

      <footer className={styles.footer}>
        <div className={styles.footerMeta}>
          <BadgeMidasErp />
          <PiedPageLegal />
        </div>
        <div className={styles.footerLinks}>
          <Link href={lienAccueil}>Accueil</Link>
          <Link href={lienEvenements}>Événements</Link>
        </div>
      </footer>
    </main>
  );
}
