import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { pagesPubliques } from "@/db/schema-metier";
import { rendreTexteRiche } from "@/lib/texte-riche";
import BadgeMidasErp from "@/components/badge-midaserp";
import { estExpiree } from "@/lib/expiration-pages";

export const dynamic = "force-dynamic";

export default async function VitrinePageDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [page] = await db
    .select()
    .from(pagesPubliques)
    .where(and(eq(pagesPubliques.id, id), eq(pagesPubliques.publie, true)))
    .limit(1);

  if (!page || estExpiree(page.expireLe)) {
    notFound();
  }

  const photos = page.photoUrls?.split("\n").filter(Boolean) ?? [];

  return (
    <main>
      <h1>{page.titre}</h1>
      {page.date && <p>{page.date}</p>}
      {photos.map((url) => (
        // Photos de pages publiques : URL externe fournie par le client,
        // validée (http/https) à l'enregistrement, pas d'image Next/distante
        // à préconfigurer.
        <img
          key={url}
          src={url}
          alt={page.titre}
          className="page-publique__photo"
        />
      ))}
      <div
        dangerouslySetInnerHTML={{ __html: rendreTexteRiche(page.contenu) }}
      />
      <BadgeMidasErp />
    </main>
  );
}
