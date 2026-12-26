import { NextResponse } from "next/server";
import { supprimerCookieSessionCommunaute } from "@/lib/communaute-auth";

export async function POST() {
  const response = NextResponse.json({ ok: true });
  supprimerCookieSessionCommunaute(response);
  return response;
}
