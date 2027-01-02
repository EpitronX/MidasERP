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
import { avecCache } from "@/lib/cache-redis";

export const dynamic = "force-dynamic";

// Page vitrine publique, visitée sans session par n'importe qui : forte
// variation de trafic (pic autour d'un événement). Mise en cache 30 s par
// id+langue plutôt qu'invalidation explicite à chaque écriture : un délai
// de 30 s avant qu'une modification apparaisse est acceptable ici, pour une
// implémentation bien plus simple.
const CACHE_TTL_SECONDES = 30;

export default async function VitrinePageDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ lang?: string }>;
}) {
  const { id } = await params;
  const langue = langueValide((await searchParams).lang);

  const donnees = await avecCache(
    `vitrine:page:${id}:${langue ?? "defaut"}`,
    CACHE_TTL_SECONDES,
    async () => {
      const [page] = await db
        .select()
        .from(pagesPubliques)
        .where(and(eq(pagesPubliques.id, id), eq(pagesPubliques.publie, true)))
        .limit(1);

      if (!page || estExpiree(page.expireLe)) {
        return null;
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

      return {
        id: page.id,
        titre: traduction?.titre ?? page.titre,
        contenu: traduction?.contenu ?? page.contenu,
        date: page.date,
        photoUrls: page.photoUrls,
      };
    },
  );

  if (!donnees) {
    notFound();
  }

  const { titre, contenu } = donnees;
  const photos = donnees.photoUrls?.split("\n").filter(Boolean) ?? [];

  return (
    <main>
      <h1>{titre}</h1>
      <SelecteurLangue cheminBase={`/vitrine/${donnees.id}`} langueActuelle={langue} />
      {donnees.date && <p>{donnees.date}</p>}
      {photos.map((url) => (
        // Photos de pages publiques : URL externe fournie par le client,
        // validée (http/https) à l'enregistrement, pas d'image Next/distante
        // à préconfigurer.
        <img key={url} src={url} alt={titre} className="page-publique__photo" />
      ))}
      <div dangerouslySetInnerHTML={{ __html: rendreTexteRiche(contenu) }} />
      <BadgeMidasErp />
      <PiedPageLegal />
    </main>
  );
}
