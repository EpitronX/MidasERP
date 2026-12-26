import { db } from "@/db";
import { evenements, artistes } from "@/db/schema-metier";
import PaiementForm from "../paiement-form";

export const dynamic = "force-dynamic";

export default async function NouveauPaiementPage() {
  const [evenementsDisponibles, artistesDisponibles] = await Promise.all([
    db.select({ id: evenements.id, nom: evenements.nom }).from(evenements),
    db.select({ id: artistes.id, nom: artistes.nom }).from(artistes),
  ]);

  return (
    <main>
      <h1>Nouveau paiement</h1>
      <PaiementForm
        evenementsDisponibles={evenementsDisponibles}
        artistesDisponibles={artistesDisponibles}
      />
    </main>
  );
}
