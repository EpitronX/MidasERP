// Export FEC (Fichier des Écritures Comptables), norme fixée par l'article
// A47 A-1 du Livre des procédures fiscales (arrêté du 29 décembre 2013
// modifié). Référence vérifiée en ligne le 26/12/2026 : 18 champs, dates
// AAAAMMJJ, montants en colonnes Debit/Credit séparées (valeurs absolues,
// virgule décimale, pas de séparateur de milliers), encodage ASCII,
// ISO 8859-15 ou Unicode UTF-8.
//
// Limite de ce générateur, à signaler à l'association : la table
// `mouvements` est une écriture à parti simple (un seul montant, un sens
// libre) et non un plan comptable complet. Chaque mouvement produit donc
// deux lignes FEC équilibrées (compte métier renseigné au cas par cas +
// contrepartie trésorerie), mais seulement si un numéro de compte et un
// sens reconnu ont été saisis. Un mouvement incomplet n'est jamais exporté
// avec un compte inventé : il est listé en lacune pour correction avant
// export.
//
// Séparateur retenu : tabulation (une des deux conventions usuelles avec
// le "|", la norme ne l'impose pas — cf. VI.1°c du texte). Signaler si
// l'expert-comptable de l'association demande l'autre convention.

export type MouvementExportFec = {
  id: string;
  date: string; // AAAA-MM-JJ
  poste: string;
  sens: string;
  montant: string;
  justificatif: string | null;
  compteNum: string | null;
  compteLib: string | null;
  compteTresorerieNum: string;
  compteTresorerieLib: string;
  journalCode: string;
  journalLib: string;
  pieceDate: string | null;
  ecritureLib: string | null;
};

// Facture émise validée (ou avoir), pour le journal ventes (VE) du FEC
// (PME au réel). Une facture ne connaît pas de "compte métier" par
// mouvement comme la trésorerie associative : on retient les comptes
// standards du plan comptable général (706 vente de prestations, 445710
// TVA collectée, 411 client), suffisants pour un export FEC basique.
export type FactureExportFec = {
  id: string;
  numero: string;
  statut: "validee" | "avoir";
  dateEmission: string; // AAAA-MM-JJ
  montantHt: string;
  montantTva: string;
  montantTtc: string;
  contactNom: string | null;
};

export type LacuneFec = {
  mouvementId: string;
  date: string;
  poste: string;
  motif:
    | "compte_manquant"
    | "sens_non_reconnu"
    | "montant_invalide";
};

export type ResultatFec = {
  contenu: string;
  nomFichier: string;
  nombreMouvementsExportes: number;
  nombreLignes: number;
  totalDebit: string;
  totalCredit: string;
  equilibre: boolean;
  lacunes: LacuneFec[];
};

const ENTETES = [
  "JournalCode",
  "JournalLib",
  "EcritureNum",
  "EcritureDate",
  "CompteNum",
  "CompteLib",
  "CompAuxNum",
  "CompAuxLib",
  "PieceRef",
  "PieceDate",
  "EcritureLib",
  "Debit",
  "Credit",
  "EcritureLet",
  "DateLet",
  "ValidDate",
  "Montantdevise",
  "Idevise",
] as const;

const SEPARATEUR = "\t";

function sansAccents(texte: string): string {
  return texte.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

// "entree" (produit/recette, crédite le compte métier) ou "sortie"
// (charge/dépense, débite le compte métier) ; null si non reconnu. Le
// champ `sens` reste un texte libre côté saisie (cf. src/lib/validation.ts),
// cette fonction n'en déduit que ce qu'elle reconnaît avec certitude.
export function normaliserSens(sens: string): "entree" | "sortie" | null {
  const valeur = sansAccents(sens.trim().toLowerCase());
  if (["entree", "entrees", "recette", "produit", "credit"].includes(valeur)) {
    return "entree";
  }
  if (
    ["sortie", "sorties", "depense", "charge", "debit"].includes(valeur)
  ) {
    return "sortie";
  }
  return null;
}

export function dateFec(date: string): string {
  return date.replace(/-/g, "");
}

// Formate un montant en valeur absolue au format FEC (virgule décimale,
// deux décimales, pas de séparateur de milliers) par manipulation de
// chaîne plutôt que par un calcul flottant, pour ne jamais introduire
// d'arrondi au centime qui ne soit pas déjà dans la donnée source.
export function montantAbsoluFec(montant: string): string | null {
  let valeur = montant.trim();
  if (valeur.startsWith("+") || valeur.startsWith("-")) {
    valeur = valeur.slice(1);
  }
  if (!/^\d+(\.\d+)?$/.test(valeur)) return null;

  const [entierBrut, decimalBrut = ""] = valeur.split(".");
  const entier = entierBrut.replace(/^0+(?=\d)/, "");
  const decimal = (decimalBrut + "00").slice(0, 2);
  const estZero = /^0*$/.test(entier) && /^0*$/.test(decimal);
  if (estZero) return null;

  return `${entier},${decimal}`;
}

function champFec(valeur: string): string {
  // Un champ FEC ne doit pas contenir le séparateur ni de retour ligne.
  return valeur.replace(/[\t\r\n]/g, " ").trim();
}

function ligneFec(valeurs: Record<(typeof ENTETES)[number], string>): string {
  return ENTETES.map((cle) => champFec(valeurs[cle])).join(SEPARATEUR);
}

/**
 * Construit le contenu FEC pour un ensemble de mouvements déjà filtré sur
 * la période voulue. Les mouvements incomplets (compte ou sens manquant,
 * montant invalide) sont exclus et renvoyés dans `lacunes` : rien n'est
 * exporté avec une donnée devinée.
 */
export function genererFec(
  mouvements: MouvementExportFec[],
  options: { siren?: string; dateCloture: string },
  factures: FactureExportFec[] = [],
): ResultatFec {
  const tries = [...mouvements].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });

  const lacunes: LacuneFec[] = [];
  const lignes: string[] = [ligneFec(Object.fromEntries(
    ENTETES.map((e) => [e, e]),
  ) as Record<(typeof ENTETES)[number], string>)];

  let totalDebitCentimes = 0;
  let totalCreditCentimes = 0;
  let numero = 0;
  let nombreMouvementsExportes = 0;

  for (const mouvement of tries) {
    const sens = normaliserSens(mouvement.sens);
    if (!sens) {
      lacunes.push({
        mouvementId: mouvement.id,
        date: mouvement.date,
        poste: mouvement.poste,
        motif: "sens_non_reconnu",
      });
      continue;
    }
    if (!mouvement.compteNum || !mouvement.compteNum.trim()) {
      lacunes.push({
        mouvementId: mouvement.id,
        date: mouvement.date,
        poste: mouvement.poste,
        motif: "compte_manquant",
      });
      continue;
    }
    const montant = montantAbsoluFec(mouvement.montant);
    if (!montant) {
      lacunes.push({
        mouvementId: mouvement.id,
        date: mouvement.date,
        poste: mouvement.poste,
        motif: "montant_invalide",
      });
      continue;
    }

    numero += 1;
    const ecritureNum = String(numero).padStart(6, "0");
    const ecritureDate = dateFec(mouvement.date);
    const pieceDate = dateFec(mouvement.pieceDate ?? mouvement.date);
    const ecritureLib = mouvement.ecritureLib ?? mouvement.poste;
    const pieceRef = mouvement.justificatif ?? "";
    const zero = "0,00";

    const [debitMetier, creditMetier, debitTresorerie, creditTresorerie] =
      sens === "sortie"
        ? [montant, zero, zero, montant]
        : [zero, montant, montant, zero];

    const commun = {
      EcritureNum: ecritureNum,
      EcritureDate: ecritureDate,
      CompAuxNum: "",
      CompAuxLib: "",
      PieceRef: pieceRef,
      PieceDate: pieceDate,
      EcritureLib: ecritureLib,
      EcritureLet: "",
      DateLet: "",
      ValidDate: ecritureDate,
      Montantdevise: "",
      Idevise: "",
    };

    lignes.push(
      ligneFec({
        JournalCode: mouvement.journalCode,
        JournalLib: mouvement.journalLib,
        CompteNum: mouvement.compteNum,
        CompteLib: mouvement.compteLib ?? "",
        Debit: debitMetier,
        Credit: creditMetier,
        ...commun,
      }),
    );
    lignes.push(
      ligneFec({
        JournalCode: mouvement.journalCode,
        JournalLib: mouvement.journalLib,
        CompteNum: mouvement.compteTresorerieNum,
        CompteLib: mouvement.compteTresorerieLib,
        Debit: debitTresorerie,
        Credit: creditTresorerie,
        ...commun,
      }),
    );

    // Chaque écriture compte une ligne au débit et une au crédit pour le
    // même montant (construction ci-dessus) : la contribution aux totaux
    // est donc le montant lui-même, des deux côtés.
    nombreMouvementsExportes += 1;
    const centimes = montantEnCentimes(montant);
    totalDebitCentimes += centimes;
    totalCreditCentimes += centimes;
  }

  // Journal ventes (VE) : une facture émise validée (ou un avoir) par
  // écriture, 411 (client) contrepartie de 706 (vente) + 445710 (TVA
  // collectée). Sur un avoir, débit/crédit sont inversés (annule la
  // vente d'origine). Toujours équilibrée par construction (TTC = HT +
  // TVA), donc jamais en lacune.
  const facturesTriees = [...factures].sort((a, b) =>
    a.dateEmission === b.dateEmission
      ? a.id < b.id
        ? -1
        : 1
      : a.dateEmission < b.dateEmission
        ? -1
        : 1,
  );
  for (const facture of facturesTriees) {
    const montantHt = montantAbsoluFec(facture.montantHt);
    const montantTva = montantAbsoluFec(facture.montantTva);
    const montantTtc = montantAbsoluFec(facture.montantTtc);
    if (!montantHt || !montantTtc) continue; // TVA nulle possible (franchise), HT/TTC jamais nuls sur une facture validée

    numero += 1;
    const ecritureNum = String(numero).padStart(6, "0");
    const ecritureDate = dateFec(facture.dateEmission);
    const estAvoir = facture.statut === "avoir";
    const zero = "0,00";

    const commun = {
      EcritureNum: ecritureNum,
      EcritureDate: ecritureDate,
      CompAuxNum: "",
      CompAuxLib: "",
      PieceRef: facture.numero,
      PieceDate: ecritureDate,
      EcritureLib: facture.contactNom ?? facture.numero,
      EcritureLet: "",
      DateLet: "",
      ValidDate: ecritureDate,
      Montantdevise: "",
      Idevise: "",
    };

    const ecritures: [string, string, string, string][] = [
      ["411000", "Clients", estAvoir ? zero : montantTtc, estAvoir ? montantTtc : zero],
      ["706000", "Prestations de services", estAvoir ? montantHt : zero, estAvoir ? zero : montantHt],
    ];
    if (montantTva) {
      ecritures.push([
        "445710",
        "TVA collectée",
        estAvoir ? montantTva : zero,
        estAvoir ? zero : montantTva,
      ]);
    }

    for (const [compteNum, compteLib, debit, credit] of ecritures) {
      lignes.push(
        ligneFec({
          JournalCode: "VE",
          JournalLib: "Ventes",
          CompteNum: compteNum,
          CompteLib: compteLib,
          Debit: debit,
          Credit: credit,
          ...commun,
        }),
      );
    }

    nombreMouvementsExportes += 1;
    totalDebitCentimes += montantEnCentimes(montantTtc);
    totalCreditCentimes += montantEnCentimes(montantTtc);
  }

  const totalDebit = centimesVersMontant(totalDebitCentimes);
  const totalCredit = centimesVersMontant(totalCreditCentimes);

  const siren = options.siren ?? "SIRENINCONNU";
  const nomFichier = `${siren}FEC${dateFec(options.dateCloture)}.txt`;

  return {
    contenu: lignes.join("\r\n") + "\r\n",
    nomFichier,
    nombreMouvementsExportes,
    nombreLignes: lignes.length - 1,
    totalDebit,
    totalCredit,
    equilibre: totalDebitCentimes === totalCreditCentimes,
    lacunes,
  };
}

// Convertit un montant formaté "entier,dd" en centimes (entier JavaScript,
// exact pour les montants d'une association, loin de
// Number.MAX_SAFE_INTEGER), pour vérifier l'équilibre debit/credit par une
// addition entière plutôt qu'une addition flottante sur des décimaux.
function montantEnCentimes(montant: string): number {
  const [entier, decimal] = montant.split(",");
  return Number(entier || "0") * 100 + Number(decimal);
}

function centimesVersMontant(centimes: number): string {
  const entier = Math.trunc(centimes / 100);
  const reste = centimes % 100;
  return `${entier},${reste.toString().padStart(2, "0")}`;
}
