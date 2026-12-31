import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { connecteursProspection } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import ConnecteurProspectionForm from "./connecteur-prospection-form";

export const dynamic = "force-dynamic";

const CANAUX = [
  {
    canal: "email" as const,
    titre: "E-mail",
    description:
      "Boîte mail personnelle (Gmail, Outlook ou tout fournisseur IMAP/SMTP) : permet l'envoi et la relance automatique des campagnes e-mail.",
  },
  {
    canal: "instagram" as const,
    titre: "Instagram",
    description:
      "Compte professionnel connecté : le premier message de prospection reste manuel (règle Instagram), seules les réponses sont suivies automatiquement.",
  },
  {
    canal: "whatsapp" as const,
    titre: "WhatsApp",
    description:
      "Compte WhatsApp Business dédié à la prospection, distinct du numéro de notification d'équipe. Premier contact via un modèle de message approuvé par Meta.",
  },
];

export default async function ParametresProspectionPage() {
  // Garde de rôle (défense en profondeur, même principe que /documents) :
  // identifiants de comptes personnels (mail/Insta/WhatsApp) = PII/secrets.
  // Placée AVANT toute requête DB.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (
    !session ||
    !estAutorise(session.role as Role, "connecteursProspection", "lecture")
  ) {
    redirect("/");
  }

  // Jamais le secret chiffré, même côté rendu serveur de cette page.
  const connecteurs = await db
    .select({
      id: connecteursProspection.id,
      canal: connecteursProspection.canal,
      fournisseur: connecteursProspection.fournisseur,
      compteLabel: connecteursProspection.compteLabel,
      connecte: connecteursProspection.connecte,
      updatedAt: connecteursProspection.updatedAt,
    })
    .from(connecteursProspection);

  return (
    <main>
      <h1>Comptes de prospection</h1>
      <p>
        Connectez vos comptes personnels pour envoyer et suivre vos
        campagnes de prospection (recherche de salle, d&apos;artiste...)
        directement depuis MIDAS ERP.
      </p>
      {CANAUX.map(({ canal, titre, description }) => {
        const connecteur = connecteurs.find((c) => c.canal === canal) ?? null;
        return (
          <section key={canal}>
            <h2>{titre}</h2>
            <p>{description}</p>
            <ConnecteurProspectionForm canal={canal} connecteur={connecteur} />
          </section>
        );
      })}
    </main>
  );
}
