import { NextRequest, NextResponse } from "next/server";
import { listerEvenementsPublics } from "@/lib/repo";
import { genererFluxIcsPublic } from "@/lib/ics";

// Flux ICS public par zone (ville) et sans limite de temps par défaut,
// pour que les clubs s'abonnent depuis leur agenda. Aucune donnée
// personnelle dans ce flux.
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const liste = await listerEvenementsPublics({
    depuis: searchParams.get("depuis") ?? undefined,
    jusqua: searchParams.get("jusqua") ?? undefined,
  });

  const flux = genererFluxIcsPublic(
    liste.map((e) => ({
      id: e.id,
      titre: e.titre,
      date: e.date,
      heure: e.heure,
      lieuNom: e.lieuNom,
      ville: e.ville,
      lienBilletterie: e.lienBilletterie,
    })),
  );

  return new NextResponse(flux, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="radar-des-plateaux.ics"',
    },
  });
}
