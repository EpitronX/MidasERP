import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { redis } from "@/lib/redis";

// Healthcheck pour Docker/Traefik et les plateformes de déploiement
// (Coolify, Dokploy) : vérifie les deux dépendances dont l'app a besoin
// pour répondre correctement. N'écrit rien, ne nécessite aucune session.
export async function GET() {
  const resultats: Record<string, "ok" | "erreur"> = {};

  try {
    await db.execute(sql`select 1`);
    resultats.base_de_donnees = "ok";
  } catch {
    resultats.base_de_donnees = "erreur";
  }

  try {
    const reponse = await redis().ping();
    resultats.redis = reponse === "PONG" ? "ok" : "erreur";
  } catch {
    resultats.redis = "erreur";
  }

  const sain = Object.values(resultats).every((etat) => etat === "ok");

  return NextResponse.json(
    { statut: sain ? "ok" : "degrade", ...resultats },
    { status: sain ? 200 : 503 },
  );
}
