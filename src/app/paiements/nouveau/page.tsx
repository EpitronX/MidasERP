import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { evenements, artistes } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import PaiementForm from "../paiement-form";

export const dynamic = "force-dynamic";

export default async function NouveauPaiementPage() {
  // Garde de rôle (défense en profondeur, même principe que /pilotage) :
  // création soumise au droit `ecriture` de la MATRICE ("paiements") —
  // `pilotage` est lecture seule. Placée AVANT toute requête DB.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "paiements", "ecriture")) {
    redirect("/");
  }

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
