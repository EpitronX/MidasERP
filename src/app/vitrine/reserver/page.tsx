import { notFound } from "next/navigation";
import { and, asc, eq, gte, ne } from "drizzle-orm";
import { db } from "@/db";
import { evenements, lieux } from "@/db/schema-metier";
import { portfolioActif } from "@/lib/vitrine-portfolio";
import BadgeMidasErp from "@/components/badge-midaserp";
import PiedPageLegal from "@/components/pied-page-legal";
import ReservationForm from "./reservation-form";

export const dynamic = "force-dynamic";

// Formulaire public de réservation de billets, sans connexion. Même
// condition d'activation que /vitrine/evenements (option payante
// "portfolio vitrine") : pas de point d'entrée public tant qu'elle n'est
// pas activée pour la structure.
export default async function ReserverPage() {
  if (!(await portfolioActif())) {
    notFound();
  }

  const aujourdhui = new Date().toISOString().slice(0, 10);

  const liste = await db
    .select({
      id: evenements.id,
      nom: evenements.nom,
      date: evenements.date,
      lieuNom: lieux.nom,
    })
    .from(evenements)
    .leftJoin(lieux, eq(evenements.lieuId, lieux.id))
    .where(
      and(
        eq(evenements.archive, false),
        ne(evenements.statut, "annule"),
        gte(evenements.date, aujourdhui),
      ),
    )
    .orderBy(asc(evenements.date));

  return (
    <main>
      <h1>Réserver un billet</h1>
      {liste.length === 0 ? (
        <p>Aucune date programmée pour l&apos;instant.</p>
      ) : (
        <ReservationForm evenements={liste} />
      )}
      <BadgeMidasErp />
      <PiedPageLegal />
    </main>
  );
}
