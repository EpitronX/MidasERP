import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { pagesPubliques, pagesPubliquesTraductions } from "@/db/schema-metier";
import { rendreTexteRiche } from "@/lib/texte-riche";
import BadgeMidasErp from "@/components/badge-midaserp";
import PiedPageLegal from "@/components/pied-page-legal";
import { estExpiree } from "@/lib/expiration-pages";
import { styleCreatifActif } from "@/lib/vitrine-style";
import { langueValide } from "@/lib/traduction";
import { themeActuel } from "@/lib/theme";
import SelecteurLangue from "@/components/selecteur-langue";
import BoutonTheme from "@/components/bouton-theme";

export const dynamic = "force-dynamic";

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
  const creatif = await styleCreatifActif();
  const theme = await themeActuel();

  return (
    <main className={creatif ? "vitrine vitrine--creatif" : "vitrine"}>
      <h1>{titre}</h1>
      <SelecteurLangue cheminBase={`/vitrine/${page.id}`} langueActuelle={langue} />
      {!creatif && <BoutonTheme theme={theme} />}
      {page.date && <p>{page.date}</p>}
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
