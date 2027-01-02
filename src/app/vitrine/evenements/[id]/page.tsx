import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq, gte, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { billets, evenements, lieux, tarifsBillets } from "@/db/schema-metier";
import { portfolioActif } from "@/lib/vitrine-portfolio";
import { stripeConfigure } from "@/lib/stripe";
import { langueValide } from "@/lib/traduction";
import BadgeMidasErp from "@/components/badge-midaserp";
import PiedPageLegal from "@/components/pied-page-legal";
import SelecteurLangue from "@/components/selecteur-langue";
import BoutonAchat, { type TarifPublic } from "./bouton-achat";
import styles from "./detail.module.css";

export const dynamic = "force-dynamic";

function formatDateLongue(date: string): string {
  const d = new Date(`${date}T00:00:00`);
  if (Number.isNaN(d.getTime())) return date;
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
}

export default async function VitrineEvenementDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ paiement?: string; lang?: string }>;
}) {
  if (!(await portfolioActif())) {
    notFound();
  }

  const { id } = await params;
  const { paiement, lang } = await searchParams;
  const langue = langueValide(lang);
  const aujourdhui = new Date().toISOString().slice(0, 10);

  const [evenement] = await db
    .select({
      id: evenements.id,
      nom: evenements.nom,
      date: evenements.date,
      statut: evenements.statut,
      lieuNom: lieux.nom,
      lieuVille: lieux.ville,
      lieuAdresse: lieux.adresse,
    })
    .from(evenements)
    .leftJoin(lieux, eq(evenements.lieuId, lieux.id))
    .where(
      and(
        eq(evenements.id, id),
        eq(evenements.archive, false),
        ne(evenements.statut, "annule"),
        gte(evenements.date, aujourdhui),
      ),
    )
    .limit(1);

  if (!evenement) {
    notFound();
  }

  // Grille tarifaire (v1.2) : tarifs actifs de l'événement, ordonnés.
  const tarifsBruts = await db
    .select({
      id: tarifsBillets.id,
      libelle: tarifsBillets.libelle,
      prix: tarifsBillets.prix,
      quota: tarifsBillets.quota,
      ordre: tarifsBillets.ordre,
    })
    .from(tarifsBillets)
    .where(and(eq(tarifsBillets.evenementId, evenement.id), eq(tarifsBillets.actif, true)))
    .orderBy(tarifsBillets.ordre, tarifsBillets.createdAt);

  let tarifs: TarifPublic[] = [];
  if (tarifsBruts.length > 0) {
    const compteurs = await db
      .select({
        tarifId: billets.tarifId,
        valeur: sql<number>`count(*)::int`,
      })
      .from(billets)
      .where(and(eq(billets.evenementId, evenement.id), eq(billets.statut, "confirme")))
      .groupBy(billets.tarifId);
    const vendusParTarif = new Map<string, number>();
    for (const row of compteurs) {
      if (row.tarifId) vendusParTarif.set(row.tarifId, row.valeur);
    }
    tarifs = tarifsBruts.map((t) => {
      const vendus = vendusParTarif.get(t.id) ?? 0;
      const quotaRestant = t.quota === null ? null : Math.max(0, t.quota - vendus);
      return {
        id: t.id,
        libelle: t.libelle,
        prixCentimes: Math.round(Number(t.prix)),
        quotaRestant,
      };
    });
  }

  const paiementConfigure = stripeConfigure();
  const lienRetour = langue ? `/vitrine/evenements?lang=${langue.toLowerCase()}` : "/vitrine/evenements";
  const lieuTexte = [evenement.lieuNom, evenement.lieuAdresse, evenement.lieuVille]
    .filter(Boolean)
    .join(", ");

  return (
    <main className={styles.page}>
      <div className={styles.langRow}>
        <SelecteurLangue
          cheminBase={`/vitrine/evenements/${evenement.id}`}
          langueActuelle={langue}
        />
      </div>

      <header className={styles.hero}>
        <p className={styles.kicker}>Événement</p>
        <h1 className={styles.title}>{evenement.nom}</h1>
        <div className={styles.meta}>
          <p className={styles.metaLine}>
            <span className={styles.metaLabel}>Date :</span> {formatDateLongue(evenement.date)}
          </p>
          {lieuTexte && (
            <p className={styles.metaLine}>
              <span className={styles.metaLabel}>Lieu :</span> {lieuTexte}
            </p>
          )}
        </div>
      </header>

      {(paiement === "en_cours" || paiement === "annule") && (
        <div className={styles.statusBanner} aria-live="polite">
          {paiement === "en_cours" && (
            <p className={styles.statusMessage} role="status">
              Paiement en cours de confirmation. Votre billet sera validé après confirmation du paiement.
            </p>
          )}
          {paiement === "annule" && (
            <p className={styles.statusMessage} role="status">Paiement annulé. Vous pouvez réessayer.</p>
          )}
        </div>
      )}

      <section className={styles.section} aria-labelledby="titre-billets">
        <h2 id="titre-billets" className={styles.sectionTitle}>Billets</h2>
        <div className={styles.ticketPanel}>
          <ul className={styles.ticketList}>
            <li>
              <BoutonAchat
                evenementId={evenement.id}
                paiementConfigure={paiementConfigure}
                libelle="Billet d'entrée"
                tarifs={tarifs}
              />
            </li>
          </ul>
        </div>
      </section>

      <p className={styles.backRow}>
        <Link href={lienRetour} className={styles.backLink}>Retour aux événements</Link>
      </p>

      <footer className={styles.footer}>
        <div className={styles.footerMeta}>
          <BadgeMidasErp />
          <PiedPageLegal />
        </div>
        <div className={styles.footerLinks}>
          <Link href={lienRetour}>Événements</Link>
        </div>
      </footer>
    </main>
  );
}
