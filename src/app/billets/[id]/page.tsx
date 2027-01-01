import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import QRCode from "qrcode";
import { db } from "@/db";
import { billets, evenements, contacts, lieux } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { idSchema } from "@/lib/validation";
import BilletForm from "../billet-form";

export const dynamic = "force-dynamic";

export default async function BilletPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // Garde de rôle (défense en profondeur, même principe que /documents) :
  // la MATRICE est deny-by-default. Placée AVANT toute requête.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "billets", "lecture")) {
    redirect("/");
  }

  const { id } = await params;

  // Validation de l'identifiant AVANT la requête : un id non-UUID ne part
  // pas en base (404 propre, même comportement que les routes API).
  if (!idSchema.safeParse(id).success) {
    notFound();
  }

  const [billet] = await db
    .select()
    .from(billets)
    .where(eq(billets.id, id))
    .limit(1);

  if (!billet) {
    notFound();
  }

  // Récupère l'événement associé avec son lieu pour le calendrier
  let evenementAvecLieu = null;
  if (billet.evenementId) {
    const [ev] = await db
      .select({
        id: evenements.id,
        nom: evenements.nom,
        date: evenements.date,
        lieuId: evenements.lieuId,
        lieuNom: lieux.nom,
        lieuAdresse: lieux.adresse,
        lieuVille: lieux.ville,
      })
      .from(evenements)
      .leftJoin(lieux, eq(evenements.lieuId, lieux.id))
      .where(eq(evenements.id, billet.evenementId))
      .limit(1);
    evenementAvecLieu = ev;
  }

  const [evenementsDisponibles, contactsDisponibles] = await Promise.all([
    db.select({ id: evenements.id, nom: evenements.nom }).from(evenements),
    db.select({ id: contacts.id, nom: contacts.nom }).from(contacts),
  ]);

  // Le QR encode uniquement l'identifiant du billet : lu par /billets/scan
  // pour le contrôle d'entrée (accès mobile), il ne contient aucune donnée
  // personnelle.
  const qrDataUrl = await QRCode.toDataURL(billet.id, { margin: 1, width: 240 });

  // Le bouton de suppression dépend du droit `billets/suppression`
  // (MATRICE deny-by-default : administrateur seul) — la suppression serveur
  // est déjà refusée par la route API, on n'affiche pas un bouton qui échoue.
  const peutSupprimer = estAutorise(
    session.role as Role,
    "billets",
    "suppression",
  );

  return (
    <main>
      <h1>Billet</h1>
      <BilletForm
        billet={billet}
        evenement={evenementAvecLieu}
        evenementsDisponibles={evenementsDisponibles}
        contactsDisponibles={contactsDisponibles}
        peutSupprimer={peutSupprimer}
      />

      <section>
        <h2>Contrôle d'entrée</h2>
        <img src={qrDataUrl} alt="QR code du billet, à présenter à l'entrée" width={240} height={240} />
        <p>
          {billet.scanneLe
            ? `Scanné le ${new Date(billet.scanneLe).toLocaleString("fr-FR")}.`
            : "Pas encore scanné."}
        </p>
      </section>
    </main>
  );
}