// Export global asynchrone (réversibilité complète, choix D confirmé :
// attendre la file pg-boss partagée plutôt qu'en créer une quatrième, voir
// src/lib/file-attente.ts). Traité par le worker (src/workers/index.ts),
// jamais par la requête HTTP qui le déclenche (POST /api/export-global ne
// fait que créer la ligne et planifier la tâche).
import { createWriteStream, existsSync } from "fs";
import { mkdir, readFile, stat } from "fs/promises";
import path from "path";
import { ZipArchive } from "archiver";
import PDFDocument from "pdfkit";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import {
  abonnementsPush,
  adherents,
  artistes,
  billets,
  budget,
  consentements,
  contacts,
  cotisations,
  demandesAmelioration,
  documents,
  echanges,
  echeances,
  erreursApplication,
  evenements,
  evenementsArtistes,
  exportsGlobaux,
  financements,
  lieux,
  materiel,
  mouvements,
  nouveautesVues,
  pagesPubliques,
  pagesPubliquesTraductions,
  paiements,
  preferencesNotifications,
  questionnaires,
  questionsQuestionnaire,
  reponsesQuestionnaire,
  reponsesValeurs,
  utilisateurs,
  vitrineInformations,
  vitrineInformationsTraductions,
  whatsappGroupes,
} from "@/db/schema-metier";
import { DOSSIER_DOCUMENTS } from "@/lib/documents-stockage";
import {
  DOSSIER_EXPORTS,
  DUREE_VALIDITE_LIEN_JOURS,
} from "@/lib/export-global-stockage";

// Toutes les tables métier du conteneur client, à l'exception de
// exports_globaux elle-même (méta, sans intérêt pour l'association).
// Chaque export contient donc la table "documents" (métadonnées), les
// fichiers réels étant ajoutés séparément sous pieces-justificatives/.
const TABLES_A_EXPORTER = [
  { nom: "utilisateurs", table: utilisateurs },
  { nom: "lieux", table: lieux },
  { nom: "artistes", table: artistes },
  { nom: "contacts", table: contacts },
  { nom: "evenements", table: evenements },
  { nom: "evenements_artistes", table: evenementsArtistes },
  { nom: "billets", table: billets },
  { nom: "paiements", table: paiements },
  { nom: "mouvements", table: mouvements },
  { nom: "echeances", table: echeances },
  { nom: "financements", table: financements },
  { nom: "adherents", table: adherents },
  { nom: "cotisations", table: cotisations },
  { nom: "budget", table: budget },
  { nom: "materiel", table: materiel },
  { nom: "echanges", table: echanges },
  { nom: "consentements", table: consentements },
  { nom: "pages_publiques", table: pagesPubliques },
  { nom: "pages_publiques_traductions", table: pagesPubliquesTraductions },
  { nom: "vitrine_informations", table: vitrineInformations },
  { nom: "vitrine_informations_traductions", table: vitrineInformationsTraductions },
  { nom: "questionnaires", table: questionnaires },
  { nom: "questions_questionnaire", table: questionsQuestionnaire },
  { nom: "reponses_questionnaire", table: reponsesQuestionnaire },
  { nom: "reponses_valeurs", table: reponsesValeurs },
  { nom: "documents", table: documents },
  { nom: "erreurs_application", table: erreursApplication },
  { nom: "demandes_amelioration", table: demandesAmelioration },
  { nom: "whatsapp_groupes", table: whatsappGroupes },
  { nom: "abonnements_push", table: abonnementsPush },
  { nom: "preferences_notifications", table: preferencesNotifications },
  { nom: "nouveautes_vues", table: nouveautesVues },
] as const;

// Un seul champ réellement sensible dans tout le schéma métier (le hash
// du mot de passe) : masqué plutôt qu'omis, pour que la structure des
// colonnes reste identique au schéma réel dans l'export.
function masquerChampsSensibles(nomTable: string, ligne: Record<string, unknown>) {
  if (nomTable === "utilisateurs" && "motDePasseHash" in ligne) {
    return { ...ligne, motDePasseHash: "[masqué]" };
  }
  return ligne;
}

function versCsv(lignes: Record<string, unknown>[]): string {
  if (lignes.length === 0) return "";
  const colonnes = Object.keys(lignes[0]);
  const echapper = (valeur: unknown): string => {
    if (valeur === null || valeur === undefined) return "";
    const texte =
      valeur instanceof Date ? valeur.toISOString() : String(valeur);
    if (/[",;\n]/.test(texte)) {
      return `"${texte.replace(/"/g, '""')}"`;
    }
    return texte;
  };
  const entetes = colonnes.join(";");
  const corps = lignes
    .map((ligne) => colonnes.map((colonne) => echapper(ligne[colonne])).join(";"))
    .join("\n");
  return `${entetes}\n${corps}`;
}

async function construireManifeste(donnees: {
  demandePar: string;
  genereLe: Date;
  compteurs: { nom: string; nombre: number }[];
  piecesManquantes: string[];
}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50 });
    const morceaux: Buffer[] = [];
    doc.on("data", (morceau) => morceaux.push(morceau));
    doc.on("end", () => resolve(Buffer.concat(morceaux)));
    doc.on("error", reject);

    doc.fontSize(18).text("MIDAS ERP — Export global des données", { align: "left" });
    doc
      .fontSize(10)
      .fillColor("#555555")
      .text(`Généré le ${donnees.genereLe.toLocaleString("fr-FR")}`)
      .text(`Demandé par : ${donnees.demandePar}`);
    doc.moveDown();
    doc.fillColor("#000000").fontSize(13).text("Contenu de l'archive");
    doc.fontSize(10);
    for (const { nom, nombre } of donnees.compteurs) {
      doc.text(`• ${nom} : ${nombre} enregistrement(s) (data/${nom}.json, data/${nom}.csv)`);
    }
    doc.moveDown();
    doc
      .fontSize(10)
      .text(
        "Les pièces justificatives (documents GED) sont jointes sous pieces-justificatives/, nommées par leur identifiant.",
      );
    if (donnees.piecesManquantes.length > 0) {
      doc.moveDown();
      doc.fillColor("#b91c1c").fontSize(11).text("Pièces introuvables au moment de l'export :");
      doc.fontSize(9);
      for (const manquante of donnees.piecesManquantes) {
        doc.text(`• ${manquante}`);
      }
    }
    doc.end();
  });
}

/**
 * Traitement de la tâche "metier.export_global" (voir
 * src/workers/index.ts). Ne lève jamais : toute erreur est consignée sur
 * la ligne exports_globaux elle-même (statut "echec"), pour rester
 * visible dans /export-global sans faire échouer indéfiniment la tâche
 * pg-boss (qui réessaierait sinon un travail déjà en partie fait).
 */
export async function traiterExportGlobal(donnees: { exportId: string }): Promise<void> {
  const { exportId } = donnees;

  const [demande] = await db
    .select()
    .from(exportsGlobaux)
    .where(eq(exportsGlobaux.id, exportId))
    .limit(1);
  if (!demande) return;

  await db
    .update(exportsGlobaux)
    .set({ statut: "en_cours" })
    .where(eq(exportsGlobaux.id, exportId));

  try {
    const [demandeur] = await db
      .select({ nom: utilisateurs.nom, email: utilisateurs.email })
      .from(utilisateurs)
      .where(eq(utilisateurs.id, demande.demandeParId))
      .limit(1);

    await mkdir(DOSSIER_EXPORTS, { recursive: true });
    const nomFichier = `${exportId}.zip`;
    const cheminAbsolu = path.join(DOSSIER_EXPORTS, nomFichier);

    const sortie = createWriteStream(cheminAbsolu);
    const archive = new ZipArchive({ zlib: { level: 9 } });
    const ecritureTerminee = new Promise<void>((resolve, reject) => {
      sortie.on("close", resolve);
      archive.on("error", reject);
      sortie.on("error", reject);
    });
    archive.pipe(sortie);

    const compteurs: { nom: string; nombre: number }[] = [];
    for (const { nom, table } of TABLES_A_EXPORTER) {
      const lignes = (await db.select().from(table)) as Record<string, unknown>[];
      const lignesNettoyees = lignes.map((ligne) => masquerChampsSensibles(nom, ligne));
      compteurs.push({ nom, nombre: lignesNettoyees.length });
      archive.append(JSON.stringify(lignesNettoyees, null, 2), {
        name: `data/${nom}.json`,
      });
      archive.append(versCsv(lignesNettoyees), { name: `data/${nom}.csv` });
    }

    const piecesManquantes: string[] = [];
    const listeDocuments = await db
      .select({
        id: documents.id,
        nomOriginal: documents.nomOriginal,
        cheminFichier: documents.cheminFichier,
      })
      .from(documents);
    for (const piece of listeDocuments) {
      const cheminSource = path.join(DOSSIER_DOCUMENTS, piece.cheminFichier);
      if (existsSync(cheminSource)) {
        const extension = path.extname(piece.nomOriginal) || path.extname(piece.cheminFichier);
        archive.append(await readFile(cheminSource), {
          name: `pieces-justificatives/${piece.id}${extension}`,
        });
      } else {
        piecesManquantes.push(`${piece.id} (${piece.nomOriginal})`);
      }
    }

    const manifeste = await construireManifeste({
      demandePar: demandeur ? `${demandeur.nom} (${demandeur.email})` : "inconnu",
      genereLe: new Date(),
      compteurs,
      piecesManquantes,
    });
    archive.append(manifeste, { name: "manifeste.pdf" });

    await archive.finalize();
    await ecritureTerminee;

    const infos = await stat(cheminAbsolu);
    const expireLe = new Date();
    expireLe.setDate(expireLe.getDate() + DUREE_VALIDITE_LIEN_JOURS);

    await db
      .update(exportsGlobaux)
      .set({
        statut: "termine",
        cheminArchive: nomFichier,
        tailleOctets: infos.size,
        expireLe,
        termineLe: new Date(),
      })
      .where(eq(exportsGlobaux.id, exportId));
  } catch (erreur) {
    await db
      .update(exportsGlobaux)
      .set({
        statut: "echec",
        erreur: erreur instanceof Error ? erreur.message : "Erreur inconnue",
      })
      .where(eq(exportsGlobaux.id, exportId));
  }
}
