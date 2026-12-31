import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { documents } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { gedActive } from "@/lib/ged-activation";
import { idSchema } from "@/lib/validation";
import BoutonSuppression from "@/components/bouton-suppression";
import SignatureForm from "./signature-form";

export const dynamic = "force-dynamic";

const LIBELLES_STATUT_SIGNATURE: Record<string, string> = {
  non_concerne: "Non concerné",
  brouillon: "Brouillon",
  envoye_signature: "Envoyé à la signature",
  signe: "Signé",
};

export default async function DocumentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // Garde de rôle (défense en profondeur, même principe que /pilotage) :
  // placée AVANT le gate module et toute requête DB.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "documents", "lecture")) {
    redirect("/");
  }

  // Droits explicites de la session : suppression réservée à l'administrateur
  // (MATRICE documents), écriture admin + gestionnaire → conditionnent
  // respectivement le bouton de retrait et le formulaire de signature.
  const peutSupprimer = estAutorise(
    session.role as Role,
    "documents",
    "suppression",
  );
  const peutEditer = estAutorise(session.role as Role, "documents", "ecriture");

  // Gate module (fail-closed) : même écran que la liste quand la GED n'est
  // pas active sur le palier du client.
  const active = await gedActive();

  if (!active) {
    return (
      <main>
        <h1>Documents</h1>
        <p>
          La GED (gestion électronique de documents) est réservée aux paliers
          Pro et Custom.
        </p>
      </main>
    );
  }

  const { id } = await params;

  // Validation de l'identifiant AVANT la requête : un id non-UUID ne part
  // pas en base (404 propre, même comportement que les routes API).
  if (!idSchema.safeParse(id).success) {
    notFound();
  }

  const [document] = await db
    .select()
    .from(documents)
    .where(eq(documents.id, id))
    .limit(1);

  if (!document || document.retireLe) {
    notFound();
  }

  return (
    <main>
      <h1>{document.nom}</h1>
      <p>Type : {document.typeDocument}</p>
      <p>Date : {document.dateDocument ?? "—"}</p>
      {document.description && <p>{document.description}</p>}
      <p>
        Statut de signature :{" "}
        {LIBELLES_STATUT_SIGNATURE[document.statutSignature] ?? document.statutSignature}
      </p>
      <p>
        <a href={`/api/documents/${document.id}/fichier`}>
          Télécharger ({document.nomOriginal})
        </a>
      </p>
      {["contrat", "convention", "devis"].includes(document.typeDocument) && (
        <SignatureForm
          documentId={document.id}
          statutSignature={document.statutSignature}
          peutEditer={peutEditer}
        />
      )}
      <BoutonSuppression
        url={`/api/documents/${document.id}`}
        redirectionApres="/documents"
        libelle="Retirer"
        confirmation="Confirmez-vous le retrait de ce document ? Il reste archivé mais ne sera plus listé."
        afficher={peutSupprimer}
      />
    </main>
  );
}
