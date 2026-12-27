import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { impersonations } from "@/db/schema-metier";
import { obtenirImpersonationActive } from "@/lib/autorisation";
import { consignerAudit } from "@/lib/audit";

export async function POST(request: NextRequest) {
  const impersonation = obtenirImpersonationActive(request);
  if (!impersonation) {
    return NextResponse.json({ error: "Aucune usurpation en cours" }, { status: 409 });
  }

  await db
    .update(impersonations)
    .set({ finLe: new Date() })
    .where(eq(impersonations.id, impersonation.impersonationId));

  // consignerAudit déduit l'auteur via obtenirSession(request), qui bascule
  // sur l'identité usurpée tant que le cookie "impersonation" est présent
  // (voir src/lib/autorisation.ts) : on le retire de la requête en cours
  // juste avant, pour que l'audit de fin d'usurpation retombe bien sur le
  // vrai administrateur, pas sur l'utilisateur usurpé.
  request.cookies.delete("impersonation");

  await consignerAudit(db, request, {
    action: "modification",
    table: "utilisateurs",
    entiteId: impersonation.utilisateurCibleId,
    avant: {
      impersonation: "active",
      impersonationId: impersonation.impersonationId,
      administrateurId: impersonation.administrateurId,
    },
    apres: { impersonation: "fin" },
  });

  const response = NextResponse.json({ ok: true });
  response.cookies.delete("impersonation");
  return response;
}
