import { desc } from "drizzle-orm";
import { db } from "@/db";
import { guidelineModules } from "@/db/schema";
import { rendreTexteRiche } from "@/lib/texte-riche";

export const dynamic = "force-dynamic";

export default async function CharteModulesPage() {
  const [charte] = await db
    .select()
    .from(guidelineModules)
    .orderBy(desc(guidelineModules.misAJourLe))
    .limit(1);

  return (
    <main>
      <h1>Charte de publication des modules</h1>
      {charte ? (
        <>
          <p>Version {charte.version}</p>
          <div dangerouslySetInnerHTML={{ __html: rendreTexteRiche(charte.contenu) }} />
        </>
      ) : (
        <p>La charte n&apos;est pas encore publiée.</p>
      )}
    </main>
  );
}
