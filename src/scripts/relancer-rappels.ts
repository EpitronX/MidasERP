import { and, count, eq, isNotNull } from "drizzle-orm";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { db } from "../db";
import { contacts, evenements, lieux, pagesPubliques, utilisateurs } from "../db/schema-metier";
import { envoyerEmailBrevoLot, estBrevoEmailConfigure } from "../lib/notifications/brevo";
import { notifier } from "../lib/push";
import {
  calculerDateDemain,
  chargerClesDedupDepuisJson,
  cleDedupAlerteQuota,
  cleDedupRappelJ1,
  construireMessageAlerteQuota,
  construireMessageRappelJ1,
  dejaAlerteQuotaAujourdhui,
  dejaRappele,
  doitAlerterQuota,
  estEvenementARappeler,
  formaterDateIso,
  lirePlafondEnv,
  projeterDateLimiteQuota,
  serialiserClesDedup,
} from "../lib/rappels";

// Cron quotidien (pattern traduire-vitrine.ts) :
// - Rappel J-1 des événements (non archivés, non annulés) -> email admin/gestionnaires + push.
// - Alerte quota 80 % (contacts email / pages publiques) -> email admin/gestionnaires.
// Dégradation silencieuse : sans config Brevo, les emails sont ignorés (no-op propre) ;
// le push reste tenté si VAPID configuré. Sortie 0 en cas de no-op.
//
// Dédup sans migration (pas de table dédiée) :
// - J-1 : horizon quotidien (cible = dateDemain, cron 1x/jour) + fichier temp best-effort.
// - Quota : dédup quotidienne par (type, jour) via fichier temp best-effort.

const FICHIER_DEDUP = join(tmpdir(), "midaserp-relances-dedup.json");

type DedupState = { cles: Set<string>; chemin: string };

async function chargerDedup(chemin: string): Promise<DedupState> {
  try {
    const contenu = await readFile(chemin, "utf8");
    return { cles: chargerClesDedupDepuisJson(contenu), chemin };
  } catch {
    return { cles: new Set(), chemin };
  }
}

async function sauvegarderDedup(state: DedupState): Promise<void> {
  try {
    await mkdir(join(state.chemin, ".."), { recursive: true });
    await writeFile(state.chemin, serialiserClesDedup(state.cles), "utf8");
  } catch {
    // Best-effort : la dédup primaire (horizon quotidien / cron 1x) reste valide.
  }
}

async function listerDestinatairesAdmin(): Promise<Array<{ email: string; nom: string | null }>> {
  // Rôles admin/gestionnaire (MATRICE : rôles de pilotage opérationnel).
  const rolesCibles = new Set(["administrateur", "gestionnaire"]);
  const avecRole = await db
    .select({ email: utilisateurs.email, nom: utilisateurs.nom, role: utilisateurs.role })
    .from(utilisateurs)
    .where(and(eq(utilisateurs.actif, true), isNotNull(utilisateurs.email)));

  const destinataires: Array<{ email: string; nom: string | null }> = avecRole
    .filter((u) => rolesCibles.has(u.role) && typeof u.email === "string" && u.email.trim() !== "")
    .map((u) => ({ email: (u.email as string).trim(), nom: (u.nom ?? null) as string | null }));

  // Fallback configurable : FEEDBACK_EMAIL_DESTINATAIRE si aucun admin joignable.
  if (destinataires.length === 0) {
    const fallback = process.env.FEEDBACK_EMAIL_DESTINATAIRE?.trim();
    if (fallback) destinataires.push({ email: fallback, nom: null });
  }

  // Dédup par email (insensible à la casse).
  const uniques = new Map<string, { email: string; nom: string | null }>();
  for (const d of destinataires) {
    const k = d.email.toLowerCase();
    if (!uniques.has(k)) uniques.set(k, d);
  }
  return [...uniques.values()];
}

async function traiterRappelsJ1(
  dateReference: Date,
  destinataires: Array<{ email: string; nom: string | null }>,
  dedup: DedupState,
): Promise<number> {
  const demain = calculerDateDemain(dateReference);
  const lignes = await db
    .select({
      id: evenements.id,
      nom: evenements.nom,
      date: evenements.date,
      statut: evenements.statut,
      archive: evenements.archive,
      lieuNom: lieux.nom,
    })
    .from(evenements)
    .leftJoin(lieux, eq(evenements.lieuId, lieux.id))
    .where(eq(evenements.date, demain));

  let envoyes = 0;
  for (const evt of lignes) {
    if (!estEvenementARappeler(evt, demain)) continue;
    const cle = cleDedupRappelJ1(evt.id, demain);
    if (dejaRappele(evt.id, demain, dedup.cles)) continue;

    const message = construireMessageRappelJ1({
      nom: evt.nom,
      date: evt.date,
      lieuNom: evt.lieuNom,
    });

    if (destinataires.length > 0 && estBrevoEmailConfigure()) {
      await envoyerEmailBrevoLot(destinataires, message.sujet, message.texte);
    }

    // Push staff (admin/gestionnaires) — notifier() gère la dégradation VAPID.
    await notifier("billetterie", {
      titre: "Rappel événement (J-1)",
      corps: `« ${evt.nom} » a lieu demain (${evt.date}${evt.lieuNom ? ` — ${evt.lieuNom}` : ""}).`,
      url: `/evenements/${evt.id}`,
    });

    dedup.cles.add(cle);
    envoyes += 1;
  }

  if (lignes.length > 0) {
    console.log(`[rappels] J-1 ${demain}: ${lignes.length} événement(s) demain, ${envoyes} rappel(s) envoyé(s).`);
  } else {
    console.log(`[rappels] J-1 ${demain}: aucun événement demain.`);
  }
  return envoyes;
}

async function traiterAlertesQuota(
  dateReference: Date,
  destinataires: Array<{ email: string; nom: string | null }>,
  dedup: DedupState,
): Promise<number> {
  const jourIso = formaterDateIso(dateReference);
  // Période de projection : depuis le 1er du mois courant (garde RampSend doc).
  const debutMoisIso = `${jourIso.slice(0, 8)}01`;
  const joursEcoules = Math.max(1, Math.floor((dateReference.getTime() - new Date(`${debutMoisIso}T00:00:00Z`).getTime()) / 86_400_000) + 1);

  const plafonds: Array<{
    type: "contacts_email" | "pages_publiques";
    libelle: string;
    actuel: number;
    plafond: number | null;
  }> = [];

  const plafondContacts = lirePlafondEnv(process.env.PLAFOND_CONTACTS_EMAIL);
  if (plafondContacts !== null) {
    const [{ valeur }] = await db
      .select({ valeur: count() })
      .from(contacts)
      .where(isNotNull(contacts.email));
    plafonds.push({
      type: "contacts_email",
      libelle: "Contacts email (annuaire)",
      actuel: Number(valeur ?? 0),
      plafond: plafondContacts,
    });
  }

  const plafondPages = lirePlafondEnv(process.env.PLAFOND_PAGES_PUBLIQUES);
  if (plafondPages !== null) {
    const [{ valeur }] = await db.select({ valeur: count() }).from(pagesPubliques);
    plafonds.push({
      type: "pages_publiques",
      libelle: "Pages publiques",
      actuel: Number(valeur ?? 0),
      plafond: plafondPages,
    });
  }

  let alertes = 0;
  for (const p of plafonds) {
    if (p.plafond === null) continue;
    if (!doitAlerterQuota(p.actuel, p.plafond)) continue;
    if (dejaAlerteQuotaAujourdhui(p.type, jourIso, dedup.cles)) continue;

    const dateLimiteEstimee = projeterDateLimiteQuota({
      actuel: p.actuel,
      plafond: p.plafond,
      joursEcoules,
      dateReferenceIso: jourIso,
    });
    const message = construireMessageAlerteQuota({
      libelle: p.libelle,
      actuel: p.actuel,
      plafond: p.plafond,
      dateLimiteEstimee,
    });

    if (destinataires.length > 0 && estBrevoEmailConfigure()) {
      await envoyerEmailBrevoLot(destinataires, message.sujet, message.texte);
    } else {
      console.log(`[rappels] Alerte quota ${p.type} détectée (${p.actuel}/${p.plafond}) mais email non configuré.`);
    }

    dedup.cles.add(cleDedupAlerteQuota(p.type, jourIso));
    alertes += 1;
  }

  if (plafonds.length === 0) {
    console.log("[rappels] Quotas : aucun plafond configuré (PLAFOND_* absent) — no-op.");
  } else {
    console.log(`[rappels] Quotas : ${plafonds.length} compteur(s) vérifié(s), ${alertes} alerte(s).`);
  }
  return alertes;
}

async function main() {
  const dateReference = new Date();
  const dedup = await chargerDedup(FICHIER_DEDUP);
  const destinataires = await listerDestinatairesAdmin();

  if (destinataires.length === 0) {
    console.log("[rappels] Aucun destinataire admin/gestionnaire trouvé (ni fallback FEEDBACK_EMAIL_DESTINATAIRE).");
  }

  await traiterRappelsJ1(dateReference, destinataires, dedup);
  await traiterAlertesQuota(dateReference, destinataires, dedup);
  await sauvegarderDedup(dedup);
}

main()
  .then(() => process.exit(0))
  .catch((erreur) => {
    console.error("[rappels] Erreur:", erreur);
    process.exit(1);
  });
