import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifierJetonSession } from "@/lib/auth";
import { db } from "@/db";
import { parametresIa } from "@/db/schema-metier";
import ParametresIaForm from "./parametres-ia-form";

export const dynamic = "force-dynamic";

export default async function ParametresIaPage() {
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (
    !session ||
    !["administrateur", "gestionnaire", "pilotage"].includes(session.role)
  ) {
    redirect("/");
  }

  const [ligne] = await db.select().from(parametresIa).limit(1);
  const parametres = {
    actif: ligne ? ligne.actif : true,
  };

  const peutModifier = session.role === "administrateur";

  return (
    <main>
      <h1>Paramètres du copilote IA</h1>
      <p>
        Active ou désactive l&apos;assistant MIDAS (copilote IA local) pour ce
        conteneur. Le réglage s&apos;applique sans redéploiement.
      </p>
      <ParametresIaForm parametres={parametres} peutModifier={peutModifier} />
    </main>
  );
}
