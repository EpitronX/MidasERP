import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { contacts, dons } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { donSchema, idSchema, validerCorps } from "@/lib/validation";
import BoutonSuppression from "@/components/bouton-suppression";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ erreur?: string }>;
};

export default async function DonDetailPage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const { erreur } = await searchParams;

  const magasinCookies = await cookies();
  const session = verifierJetonSession(magasinCookies.get("session")?.value ?? "");

  if (!session || !estAutorise(session.role as Role, "dons", "lecture")) {
    redirect("/");
  }

  if (!idSchema.safeParse(id).success) {
    notFound();
  }

  const [don] = await db
    .select({
      id: dons.id,
      donateurId: dons.donateurId,
      donateurNom: contacts.nom,
      montant: dons.montant,
      dateDon: dons.dateDon,
      commentaire: dons.commentaire,
      createdAt: dons.createdAt,
    })
    .from(dons)
    .leftJoin(contacts, eq(dons.donateurId, contacts.id))
    .where(eq(dons.id, id))
    .limit(1);

  if (!don) {
    notFound();
  }

  const peutModifier = estAutorise(session.role as Role, "dons", "ecriture");
  const peutSupprimer = estAutorise(session.role as Role, "dons", "suppression");

  const contactsDisponibles = peutModifier
    ? await db.select({ id: contacts.id, nom: contacts.nom }).from(contacts).orderBy(contacts.nom)
    : [];

  async function enregistrerModification(formData: FormData) {
    "use server";

    const magasin = await cookies();
    const sessionCourante = verifierJetonSession(magasin.get("session")?.value ?? "");
    if (!sessionCourante || !estAutorise(sessionCourante.role as Role, "dons", "ecriture")) {
      redirect("/");
    }

    const donateurIdBrut = String(formData.get("donateurId") ?? "");
    const montantBrut = String(formData.get("montant") ?? "");
    const dateDonBrute = String(formData.get("dateDon") ?? "");
    const commentaireBrut = String(formData.get("commentaire") ?? "");

    const validation = validerCorps(donSchema, {
      donateurId: donateurIdBrut || null,
      montant: Number(montantBrut),
      dateDon: dateDonBrute || null,
      commentaire: commentaireBrut || null,
    });

    if (!validation.succes) {
      redirect(`/dons/${id}?erreur=${encodeURIComponent(validation.erreur)}`);
    }

    const d = validation.donnees;
    const [maj] = await db
      .update(dons)
      .set({
        donateurId: d.donateurId || null,
        montant: d.montant.toString(),
        dateDon: d.dateDon || null,
        commentaire: d.commentaire || null,
      })
      .where(eq(dons.id, id))
      .returning({ id: dons.id });

    if (!maj) {
      notFound();
    }

    redirect(`/dons/${id}`);
  }

  return (
    <main>
      <p>
        <Link href="/dons">← Retour à la liste des dons</Link>
      </p>

      <h1>Détail du don</h1>

      <dl>
        <dt>Montant</dt>
        <dd>{don.montant} €</dd>

        <dt>Devise</dt>
        <dd>EUR</dd>

        <dt>Donateur</dt>
        <dd>{don.donateurNom ?? "Anonyme"}</dd>

        <dt>Événement lié</dt>
        <dd>—</dd>

        <dt>Date du don</dt>
        <dd>{don.dateDon ?? "—"}</dd>

        <dt>Commentaire</dt>
        <dd>{don.commentaire ?? "—"}</dd>

        <dt>Statut</dt>
        <dd>Enregistré</dd>

        <dt>Enregistré le</dt>
        <dd>{don.createdAt.toLocaleDateString("fr-FR")}</dd>
      </dl>

      {peutModifier && (
        <section>
          <h2>Modifier le don</h2>
          {erreur && <p role="alert">{erreur}</p>}
          <form action={enregistrerModification}>
            <label>
              Donateur
              <select name="donateurId" defaultValue={don.donateurId ?? ""}>
                <option value="">Anonyme</option>
                {contactsDisponibles.map((contact) => (
                  <option key={contact.id} value={contact.id}>
                    {contact.nom}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Montant (€)
              <input
                type="number"
                name="montant"
                step="0.01"
                min="0.01"
                defaultValue={don.montant}
                required
              />
            </label>
            <label>
              Date du don
              <input type="date" name="dateDon" defaultValue={don.dateDon ?? ""} />
            </label>
            <label>
              Commentaire
              <textarea name="commentaire" defaultValue={don.commentaire ?? ""} />
            </label>
            <button type="submit">Enregistrer les modifications</button>
          </form>
        </section>
      )}

      {peutSupprimer && (
        <section>
          <h2>Suppression</h2>
          <p>La suppression est définitive. Si le don est rattaché à d&apos;autres données, elle sera refusée.</p>
          <BoutonSuppression
            url={`/api/dons/${don.id}`}
            redirectionApres="/dons"
            libelle="Supprimer ce don"
            confirmation="Confirmez-vous la suppression définitive de ce don ?"
          />
        </section>
      )}
    </main>
  );
}
