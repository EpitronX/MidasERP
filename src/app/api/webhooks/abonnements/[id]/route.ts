import { eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { webhooksAbonnements } from "@/db/schema-webhooks";
import { supprimerParId } from "@/lib/api";
import { consignerAudit } from "@/lib/audit";
import { verifierDroit } from "@/lib/autorisation";
import {
  idSchema,
  lireCorps,
  validerCorps,
  webhookAbonnementSchema,
} from "@/lib/validation";
import { sansSecret } from "@/lib/webhooks";

// Abonnements webhook sortants (P1.11) — audit 2026-031 (P2-1/P3-1/P3-2) :
// - id de l'URL validé par `idSchema` (uuid) AVANT tout accès base : un id
//   malformé ferait planter le cast uuid de la clause WHERE (500). On
//   répond 404 "Introuvable", identique à la ligne absente, pour ne pas
//   créer d'oracle sur le format des identifiants (motif de la route
//   store/commandes/[id]/rembourser).
// - corps lu via `lireCorps` (src/lib/validation.ts) : taille bornée à
//   64 Ko AVANT parse, jamais d'exception propagée (413 / 400) — remplace
//   l'appel nu `await request.json()` qui laissait remonter une SyntaxError
//   en 500.
// - l'UPDATE est journalisé dans audit_log (consignerAudit, action
//   "modification", avant/apres) DANS LA MÊME transaction que l'écriture :
//   la ligne d'audit existe si et seulement si la modification a eu lieu
//   (motif de modifierAvecAudit / de la route store/commandes/[id]/rembourser).
//   Pas de `modifierAvecAudit` ici : webhooks_abonnements n'a pas de
//   colonne `version` (aucune migration sur cette table).
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  // MATRICE deny-by-default : arbitre avant toute lecture de base ou du corps.
  const refus = verifierDroit(request, "webhooksAbonnements", "ecriture");
  if (refus) return refus;

  const { id } = await params;
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, {
      status: lecture.statut,
    });
  }

  const validation = validerCorps(
    webhookAbonnementSchema.partial(),
    lecture.corps,
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  if (Object.keys(validation.donnees).length === 0) {
    return NextResponse.json({ error: "Aucun champ a modifier" }, {
      status: 400,
    });
  }

  const misAJour = await db.transaction(async (tx) => {
    const [avant] = await tx
      .select()
      .from(webhooksAbonnements)
      .where(eq(webhooksAbonnements.id, id))
      .limit(1);
    if (!avant) return null;

    const [maj] = await tx
      .update(webhooksAbonnements)
      .set(validation.donnees)
      .where(eq(webhooksAbonnements.id, id))
      .returning();
    if (!maj) return null;

    await consignerAudit(tx, request, {
      action: "modification",
      table: "webhooksAbonnements",
      entiteId: id,
      avant,
      apres: maj,
    });

    return maj;
  });

  if (!misAJour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  // Le secret ne quitte jamais le serveur après sa création (cf. GET).
  return NextResponse.json(sansSecret(misAJour));
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  // Droit d'abord (deny-by-default), puis id validé : l'id malformé ne
  // doit ni contourner le refus RBAC ni faire planter le WHERE (500).
  const refus = verifierDroit(request, "webhooksAbonnements", "suppression");
  if (refus) return refus;

  const { id } = await params;
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }
  // supprimerParId recontrôle le droit (idempotent) puis journalise la
  // suppression dans audit_log (voir src/lib/api.ts).
  return supprimerParId(request, "webhooksAbonnements", webhooksAbonnements, id);
}
