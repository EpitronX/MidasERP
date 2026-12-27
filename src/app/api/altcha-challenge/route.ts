import { NextResponse } from "next/server";
import { creerDefiAltcha } from "@/lib/altcha";

export const dynamic = "force-dynamic";

// Public, sans session : consommé par le widget <altcha-widget> du
// formulaire de réservation (src/app/vitrine/reserver/reservation-form.tsx).
export async function GET() {
  const defi = await creerDefiAltcha();
  return NextResponse.json(defi);
}
