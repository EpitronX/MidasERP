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
  const session = obtenirSession(request);

  const liste = await db
    .select({
      nom: contacts.nom,
      email: contacts.email,
      telephone: contacts.telephone,
      accepteEmails: contacts.accepteEmails,
    })
    .from(contacts)
    .where(clauseResponsable(session, contacts.responsableId));

  const csv = genererCsv(
    [...ENTETES],
    liste.map((c) => [
      c.nom,
      c.email ?? "",
      c.telephone ?? "",
      c.accepteEmails ? "oui" : "non",
    ]),
  );

  return new NextResponse(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="contacts.csv"',
      "cache-control": "no-store",
    },
  });
}
