import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { pagesPubliques, pagesPubliquesTraductions } from "@/db/schema-metier";
import { rendreTexteRiche } from "@/lib/texte-riche";
import BadgeMidasErp from "@/components/badge-midaserp";
import PiedPageLegal from "@/components/pied-page-legal";
import { estExpiree } from "@/lib/expiration-pages";
import { langueValide } from "@/lib/traduction";
import SelecteurLangue from "@/components/selecteur-langue";
import styles from "./page-publique.module.css";

export const dynamic = "force-dynamic";

function formatDateLongue(date: string): string {
  const d = new Date(`${date}T00:00:00`);
  if (Number.isNaN(d.getTime())) return date;
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
}

export default async function VitrinePageDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ lang?: string }>;
}) {
  const { id } = await params;
  const langue = langueValide((await searchParams).lang);

  const [page] = await db
    .select()
    .from(pagesPubliques)
    .where(and(eq(pagesPubliques.id, id), eq(pagesPubliques.publie, true)))
    .limit(1);

  if (!page || estExpiree(page.expireLe)) {
    notFound();
  }

  const traduction = langue
    ? (
        await db
          .select({ titre: pagesPubliquesTraductions.titre, contenu: pagesPubliquesTraductions.contenu })
          .from(pagesPubliquesTraductions)
          .where(
            and(
              eq(pagesPubliquesTraductions.pagePubliqueId, page.id),
              eq(pagesPubliquesTraductions.langue, langue),
            ),
          )
          .limit(1)
      )[0]
    : undefined;

  const titre = traduction?.titre ?? page.titre;
  const contenu = traduction?.contenu ?? page.contenu;
  const photos = page.photoUrls?.split("\n").filter(Boolean) ?? [];
  const lienAccueil = langue ? `/vitrine?lang=${langue.toLowerCase()}` : "/vitrine";

  return (
    <main className={styles.page}>
      <div className={styles.langRow}>
        <SelecteurLangue cheminBase={`/vitrine/${page.id}`} langueActuelle={langue} />
      </div>

      <header className={styles.hero}>
        <p className={styles.kicker}>Actualité</p>
        <h1 className={styles.title}>{titre}</h1>
        {page.date && <p className={styles.date}>{formatDateLongue(page.date)}</p>}
      </header>

      <section className={styles.section} aria-label="Contenu de la page">
        <div className={styles.contentPanel}>
          {photos.length > 0 && (
            <div className={styles.photos}>
              {photos.map((url) => (
                // Photos de pages publiques : URL externe fournie par le client,
                // validée (http/https) à l'enregistrement, pas d'image Next/distante
                // à préconfigurer.
                <img key={url} src={url} alt={titre} className={styles.photo} />
              ))}
            </div>
          )}
          <div className={styles.content} dangerouslySetInnerHTML={{ __html: rendreTexteRiche(contenu) }} />
        </div>
      </section>

      <p className={styles.backRow}>
        <Link href={lienAccueil} className={styles.backLink}>Retour à l&apos;accueil</Link>
      </p>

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
