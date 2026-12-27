import type { NextRequest } from "next/server";
import { db } from "@/db";
import { auditLog } from "@/db/schema-audit";
import { obtenirSession } from "@/lib/autorisation";
import { obtenirJetonApiPublique } from "@/lib/autorisation";

export type ActionAudit = "creation" | "modification" | "suppression";

type Executeur = Pick<typeof db, "insert">;

function adresseIp(request: NextRequest): string | null {
  const xForwardedFor = request.headers.get("x-forwarded-for");
  if (xForwardedFor) return xForwardedFor.split(",")[0]?.trim() ?? null;
  return request.headers.get("x-real-ip");
}

/**
 * Écrit une ligne dans le journal d'audit immuable (table audit_log, voir
 * src/db/schema-audit.ts). À appeler pour toute écriture critique
 * (création, modification, suppression) sur une table métier, idéalement
 * dans la même transaction que l'écriture elle-même (passer `tx` plutôt que
 * `db`) pour garantir qu'une ligne d'audit existe si et seulement si
 * l'écriture a réellement eu lieu.
 */
export async function consignerAudit(
  executeur: Executeur,
  request: NextRequest,
  params: {
    action: ActionAudit;
    table: string;
    entiteId: string;
    avant?: unknown;
    apres?: unknown;
  },
) {
  const session = obtenirSession(request);
  const jetonApi = session ? null : obtenirJetonApiPublique(request);

  await executeur.insert(auditLog).values({
    utilisateurId: session?.userId ?? null,
    utilisateurRole: session?.role ?? (jetonApi ? "api_publique" : null),
    action: params.action,
    table: params.table,
    entiteId: params.entiteId,
    avant: (params.avant ?? null) as object | null,
    apres: (params.apres ?? null) as object | null,
    chemin: request.nextUrl.pathname,
    adresseIp: adresseIp(request),
  });
}
