import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { guidelineModules } from "@/db/schema";

// Charte de publication courante : publique, lue par tout auteur avant de
// soumettre un module (voir POST /api/store/modules).
export async function GET() {
  const [charte] = await db
    .select()
    .from(guidelineModules)
    .orderBy(desc(guidelineModules.misAJourLe))
    .limit(1);

  if (!charte) {
    return NextResponse.json({ error: "Charte non configurée" }, { status: 404 });
  }

  return NextResponse.json(charte);
}
