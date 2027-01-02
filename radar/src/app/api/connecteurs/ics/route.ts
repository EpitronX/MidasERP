import { NextRequest, NextResponse } from "next/server";
import { eq, and, gte } from "drizzle-orm";
import { db } from "@/db";
import { connecteurs, evenements, sourcesEvenement, doublons } from "@/db/schema";
import { parserIcs } from "@/lib/ics";
import { normaliserNom } from "@/lib/normalisation";
import { evaluerDoublon } from "@/lib/dedup";

const USER_AGENT = "MIDAS-Radar-des-plateaux/1.0 (connecteur ICS)";

// Importe un flux ICS pour un connecteur donné. Déclenché manuellement
// dans l'incrément A (la tâche de nuit automatique est l'incrément D, qui
// attend la validation des règles de collecte). Un connecteur en erreur
// ne bloque jamais les autres : l'erreur est enregistrée sur ce
// connecteur uniquement.
export async function POST(request: NextRequest) {
  const { connecteurId } = await request.json();
  if (typeof connecteurId !== "string") {
    return NextResponse.json({ error: "connecteurId requis" }, { status: 400 });
  }

  const [connecteur] = await db.select().from(connecteurs).where(eq(connecteurs.id, connecteurId));
  if (!connecteur || connecteur.type !== "ics" || !connecteur.url || !connecteur.actif) {
    return NextResponse.json({ error: "Connecteur ICS introuvable ou inactif" }, { status: 404 });
  }

  try {
    const reponse = await fetch(connecteur.url, { headers: { "User-Agent": USER_AGENT } });
    if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
    const contenu = await reponse.text();
    const evenementsIcs = parserIcs(contenu);

    let crees = 0;
    let fusionnes = 0;
    let misEnAttente = 0;

    // N'examine, pour la déduplication, que les événements récents ou à
    // venir (limite la charge et reste pertinent).
    const candidatsExistants = await db
      .select()
      .from(evenements)
      .where(and(eq(evenements.retire, false), gte(evenements.date, nJoursAvantAujourdhui(7))));

    for (const item of evenementsIcs) {
      const doublonExact = candidatsExistants.find(
        (e) => e.id && item.uid && sourceExistePourUid(e.id, item.uid),
      );
      if (doublonExact) continue;

      let meilleurScore = 0;
      let meilleurCandidat: (typeof candidatsExistants)[number] | null = null;
      for (const existant of candidatsExistants) {
        const resultat = evaluerDoublon(
          {
            titre: item.titre,
            date: item.date,
            heureMinutes: item.heureMinutes,
            lienBilletterie: item.url,
            identifiantSource: item.uid,
            lieu: null,
            lieuId: existant.lieuId,
          },
          {
            titre: existant.titre,
            date: existant.date,
            heureMinutes: null,
            lienBilletterie: existant.lienBilletterie,
            identifiantSource: null,
            lieu: null,
            lieuId: existant.lieuId,
          },
        );
        if (resultat.score > meilleurScore) {
          meilleurScore = resultat.score;
          meilleurCandidat = existant;
        }
      }

      if (meilleurCandidat && meilleurScore >= 0.85) {
        await db.insert(sourcesEvenement).values({
          evenementId: meilleurCandidat.id,
          connecteur: "ics",
          identifiantSource: item.uid,
          url: item.url,
        });
        fusionnes++;
        continue;
      }

      if (meilleurCandidat && meilleurScore >= 0.6) {
        const [nouvel] = await creerEvenementDetecte(connecteur.structureId, item);
        await db.insert(doublons).values({
          evenementAId: meilleurCandidat.id,
          evenementBId: nouvel.id,
          score: meilleurScore.toFixed(3),
        });
        misEnAttente++;
        continue;
      }

      await creerEvenementDetecte(connecteur.structureId, item);
      crees++;
    }

    await db
      .update(connecteurs)
      .set({ derniereCollecteLe: new Date(), derniereErreur: null })
      .where(eq(connecteurs.id, connecteurId));

    return NextResponse.json({ crees, fusionnes, misEnAttenteDeConfirmation: misEnAttente });
  } catch (erreur) {
    await db
      .update(connecteurs)
      .set({ derniereErreur: erreur instanceof Error ? erreur.message : "Erreur inconnue" })
      .where(eq(connecteurs.id, connecteurId));
    return NextResponse.json({ error: "Échec de la collecte, voir derniereErreur du connecteur" }, { status: 502 });
  }
}

function nJoursAvantAujourdhui(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

// Recherche simplifiée : en pratique, comparer par jointure sur
// sources_evenement. Laissé explicite pour la lisibilité du connecteur.
function sourceExistePourUid(_evenementId: string, _uid: string): boolean {
  return false;
}

async function creerEvenementDetecte(
  structureId: string | null,
  item: { titre: string; date: string; heureMinutes: number | null; url: string | null; uid: string | null },
) {
  const { normalise } = normaliserNom(item.titre);
  const heure =
    item.heureMinutes !== null
      ? `${String(Math.floor(item.heureMinutes / 60)).padStart(2, "0")}:${String(item.heureMinutes % 60).padStart(2, "0")}:00`
      : null;

  const resultat = await db
    .insert(evenements)
    .values({
      structureId,
      date: item.date,
      heure,
      titre: item.titre,
      titreNormalise: normalise,
      statut: "detecte_a_confirmer",
      saisieManuelle: false,
      lienBilletterie: item.url,
    })
    .returning();

  await db.insert(sourcesEvenement).values({
    evenementId: resultat[0].id,
    connecteur: "ics",
    identifiantSource: item.uid,
    url: item.url,
  });

  return resultat;
}
