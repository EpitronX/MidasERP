import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { db } from "@/db";
import { billets, evenements, contacts } from "@/db/schema-metier";
import BilletForm from "../billet-form";
import AnnulerBillet from "../annuler-billet";

export const dynamic = "force-dynamic";

export default async function BilletPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [billet] = await db
    .select()
    .from(billets)
    .where(eq(billets.id, id))
    .limit(1);

  if (!billet) {
    notFound();
  }

  const [evenementsDisponibles, contactsDisponibles] = await Promise.all([
    db.select({ id: evenements.id, nom: evenements.nom }).from(evenements),
    db.select({ id: contacts.id, nom: contacts.nom }).from(contacts),
  ]);

  // Le QR encode uniquement l'identifiant du billet : lu par /billets/scan
  // pour le contrôle d'entrée (accès mobile), il ne contient aucune donnée
  // personnelle.
  const qrDataUrl = await QRCode.toDataURL(billet.id, { margin: 1, width: 240 });

  return (
    <main>
      <h1>Billet</h1>
      <BilletForm
        billet={billet}
        evenementsDisponibles={evenementsDisponibles}
        contactsDisponibles={contactsDisponibles}
      />

      <section>
        <h2>Contrôle d&apos;entrée</h2>
        <img src={qrDataUrl} alt="QR code du billet, à présenter à l'entrée" width={240} height={240} />
        <p>
          {billet.scanneLe
            ? `Scanné le ${new Date(billet.scanneLe).toLocaleString("fr-FR")}.`
            : "Pas encore scanné."}
        </p>
      </section>

      {billet.annuleLe ? (
        <p role="status">
          Billet annulé le {new Date(billet.annuleLe).toLocaleString("fr-FR")}.
        </p>
      ) : (
        <AnnulerBillet billetId={billet.id} />
      )}
    </main>
  );
}
