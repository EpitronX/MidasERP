import { notFound } from "next/navigation";
import { and, eq, gte, ne } from "drizzle-orm";
import { db } from "@/db";
import { evenements, lieux } from "@/db/schema-metier";
import { portfolioActif } from "@/lib/vitrine-portfolio";
import { stripeConfigure } from "@/lib/stripe";
import { langueValide } from "@/lib/traduction";
import BadgeMidasErp from "@/components/badge-midaserp";
import PiedPageLegal from "@/components/pied-page-legal";
import SelecteurLangue from "@/components/selecteur-langue";
import BoutonAchat from "./bouton-achat";

export const dynamic = "force-dynamic";

export default async function VitrineEvenementDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ paiement?: string; lang?: string }>;
}) {
  if (!(await portfolioActif())) {
    notFound();
  }

  const { id } = await params;
  const { paiement, lang } = await searchParams;
  const langue = langueValide(lang);
  const aujourdhui = new Date().toISOString().slice(0, 10);

  const [evenement] = await db
    .select({
      id: evenements.id,
      nom: evenements.nom,
      date: evenements.date,
      statut: evenements.statut,
      lieuNom: lieux.nom,
      lieuVille: lieux.ville,
      lieuAdresse: lieux.adresse,
    })
    .from(evenements)
    .leftJoin(lieux, eq(evenements.lieuId, lieux.id))
    .where(
      and(
        eq(evenements.id, id),
        eq(evenements.archive, false),
        ne(evenements.statut, "annule"),
        gte(evenements.date, aujourdhui),
      ),
    )
    .limit(1);

  if (!evenement) {
    notFound();
  }

  const paiementConfigure = stripeConfigure();

  return (
    <main>
      <h1>{evenement.nom}</h1>
      <SelecteurLangue
        cheminBase={`/vitrine/evenements/${evenement.id}`}
        langueActuelle={langue}
      />
      <p>
        <strong>Date :</strong> {evenement.date}
      </p>
      {(evenement.lieuNom || evenement.lieuVille || evenement.lieuAdresse) && (
        <p>
          <strong>Lieu :</strong>{" "}
          {[evenement.lieuNom, evenement.lieuAdresse, evenement.lieuVille]
            .filter(Boolean)
            .join(", ")}
        </p>
      )}

      {paiement === "en_cours" && (
        <p role="status">
          Paiement en cours de confirmation. Votre billet sera validé après confirmation du paiement.
        </p>
      )}
      {paiement === "annule" && (
        <p role="status">Paiement annulé. Vous pouvez réessayer.</p>
      )}

      <section>
        <h2>Billets</h2>
        <ul>
          <li>
            <BoutonAchat
              evenementId={evenement.id}
              paiementConfigure={paiementConfigure}
              libelle="Billet d'entrée"
            />
          </li>
        </ul>
      </section>

      <p>
        <a href="/vitrine/evenements">Retour aux événements</a>
      </p>
      <BadgeMidasErp />
      <PiedPageLegal />
    </main>
  );
}
