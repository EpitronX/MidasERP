import { eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { modules } from "@/db/schema";
import { verifierDroit } from "@/lib/autorisation";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const refus = verifierDroit(request, "modules", "lecture");
  if (refus) {
    return refus;
  }

  const { slug } = await params;

  const [module_] = await db
    .select()
    .from(modules)
    .where(eq(modules.slug, slug))
    .limit(1);

  if (!module_) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(module_);
}
