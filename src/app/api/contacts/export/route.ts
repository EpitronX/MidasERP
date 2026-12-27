import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { contacts } from "@/db/schema-metier";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import { genererCsv } from "@/lib/csv";
import { clauseResponsable } from "@/lib/rls";

const ENTETES = ["nom", "email", "telephone", "accepteEmails"] as const;

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "contacts", "lecture");
  if (refus) return refus;

  const liste = await db
    .select()
    .from(contacts)
    .where(clauseResponsable(obtenirSession(request), contacts.responsableId));

  const csv = genererCsv(
    [...ENTETES],
    liste.map((c) => [c.nom, c.email ?? "", c.telephone ?? "", c.accepteEmails ? "oui" : "non"]),
  );

  return new NextResponse(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="contacts.csv"',
    },
  });
}
