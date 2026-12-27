import { notFound } from "next/navigation";
import Link from "next/link";
import { LIBELLES_PROFIL, obtenirArticleAide } from "@/lib/aide-articles";
import { rendreMarkdownAide } from "@/lib/markdown-aide";

export const dynamic = "force-dynamic";

export default async function ArticleAidePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = obtenirArticleAide(slug);

  if (!article) {
    notFound();
  }

  return (
    <main>
      <p>
        <Link href="/aide">&larr; Centre d&apos;aide</Link>
      </p>
      <p>{LIBELLES_PROFIL[article.profil]}</p>
      <div dangerouslySetInnerHTML={{ __html: rendreMarkdownAide(article.contenu) }} />
    </main>
  );
}
