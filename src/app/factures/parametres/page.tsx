import { db } from "@/db";
import { parametresFacturation } from "@/db/schema-metier";
import ParametresFacturationForm from "./parametres-facturation-form";

export const dynamic = "force-dynamic";

export default async function ParametresFacturationPage() {
  const [parametres] = await db.select().from(parametresFacturation).limit(1);

  return (
    <main>
      <h1>Paramètres de facturation</h1>
      <p>
        Identité légale de l&apos;émetteur, reprise sur chaque facture
        (Factur-X exige l&apos;identification complète du vendeur).
      </p>
      <ParametresFacturationForm parametres={parametres ?? null} />
    </main>
  );
}
