import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";

export const dynamic = "force-dynamic";

// Endpoint de supervision (Uptime Kuma, cf. infra/docker-compose.monitoring.yml) :
// public et sans donnée métier, juste une vérification que l'app répond et
// que la base est joignable. Jamais de détail d'erreur exposé publiquement.
export async function GET() {
  try {
    await db.execute(sql`select 1`);
    return NextResponse.json({ statut: "ok" });
  } catch {
    return NextResponse.json({ statut: "indisponible" }, { status: 503 });
  }
}
