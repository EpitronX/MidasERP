import { cookies } from "next/headers";
import { desc, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { contactsConfiance, utilisateurs } from "@/db/schema-metier";
import { verifierJetonSession } from "@/lib/auth";
import ContactConfianceForm from "./contact-confiance-form";

export const dynamic = "force-dynamic";

export default async function ContactsConfiancePage() {
  const magasinCookies = await cookies();
  const session = verifierJetonSession(magasinCookies.get("session")?.value ?? "");

  const liste = session
    ? await db
        .select({
          id: contactsConfiance.id,
          contactNom: utilisateurs.nom,
          delaiCarenceHeures: contactsConfiance.delaiCarenceHeures,
          actif: contactsConfiance.actif,
        })
        .from(contactsConfiance)
        .innerJoin(utilisateurs, eq(contactsConfiance.contactUtilisateurId, utilisateurs.id))
        .where(eq(contactsConfiance.titulaireId, session.userId))
        .orderBy(desc(contactsConfiance.createdAt))
    : [];

  const utilisateursDisponibles = session
    ? await db
        .select({ id: utilisateurs.id, nom: utilisateurs.nom })
        .from(utilisateurs)
        .where(ne(utilisateurs.id, session.userId))
    : [];

  return (
    <main>
      <h1>Protocole de continuité</h1>
      <p>
        Désignez un ou plusieurs tiers de confiance (expert-comptable,
        vice-président, proche) pouvant déclencher une demande d&apos;accès
        d&apos;urgence. Sans opposition de votre part avant la fin du délai
        de carence, un accès délégué temporaire (rôle gestionnaire) s&apos;ouvre
        automatiquement.
      </p>
      <table>
        <thead>
          <tr>
            <th>Tiers de confiance</th>
            <th>Délai de carence</th>
            <th>Actif</th>
          </tr>
        </thead>
        <tbody>
          {liste.map((c) => (
            <tr key={c.id}>
              <td>{c.contactNom}</td>
              <td>{c.delaiCarenceHeures} h</td>
              <td>{c.actif ? "Oui" : "Non"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>Désigner un nouveau tiers de confiance</h2>
      <ContactConfianceForm utilisateurs={utilisateursDisponibles} />
    </main>
  );
}
