import { describe, it, expect } from "vitest";
import { parserDateNaturelle, ResultatDateNaturelle } from "./date-naturelle";

// Date de référence fixe pour des tests déterministes : 15 janvier 2027 (vendredi)
const DATE_REFERENCE = new Date("2027-01-15T12:00:00.000Z");

function testerCas(
  entree: string,
  attendu: Partial<ResultatDateNaturelle> & { success: boolean },
  description: string,
) {
  it(description, () => {
    const resultat = parserDateNaturelle(entree, DATE_REFERENCE);
    expect(resultat.success).toBe(attendu.success);
    if (attendu.success) {
      expect(resultat.date).toBeInstanceOf(Date);
      expect(resultat.formatted).toBe(attendu.formatted ?? null);
    } else {
      expect(resultat.date).toBeNull();
      expect(resultat.formatted).toBeNull();
      if (attendu.error) {
        expect(resultat.error).toBe(attendu.error);
      }
    }
  });
}

describe("parserDateNaturelle - mots-clés simples", () => {
  testerCas(
    "aujourd'hui",
    { success: true, formatted: "2027-01-15" },
    '"aujourd\'hui" → date du jour (15/01/2027)',
  );

  testerCas(
    "aujourdhui",
    { success: true, formatted: "2027-01-15" },
    '"aujourdhui" (sans apostrophe) → date du jour',
  );

  testerCas(
    "demain",
    { success: true, formatted: "2027-01-16" },
    '"demain" → date du lendemain (16/01/2027)',
  );

  testerCas(
    "hier",
    { success: true, formatted: "2027-01-14" },
    '"hier" → date d\'hier (14/01/2027)',
  );

  testerCas(
    "fin du mois",
    { success: true, formatted: "2027-01-31" },
    '"fin du mois" → dernier jour du mois courant (31/01/2027)',
  );

  testerCas(
    "fin du mois courant",
    { success: true, formatted: "2027-01-31" },
    '"fin du mois courant" → dernier jour du mois courant',
  );

  testerCas(
    "début du mois",
    { success: true, formatted: "2027-01-01" },
    '"début du mois" → premier jour du mois courant (01/01/2027)',
  );

  testerCas(
    "debut du mois",
    { success: true, formatted: "2027-01-01" },
    '"debut du mois" (sans accent) → premier jour du mois courant',
  );

  testerCas(
    "début du mois courant",
    { success: true, formatted: "2027-01-01" },
    '"début du mois courant" → premier jour du mois courant',
  );

  testerCas(
    "debut du mois courant",
    { success: true, formatted: "2027-01-01" },
    '"debut du mois courant" (sans accent) → premier jour du mois courant',
  );
});

describe("parserDateNaturelle - jour de la semaine prochain", () => {
  // 15/01/2027 est un vendredi
  testerCas(
    "vendredi prochain",
    { success: true, formatted: "2027-01-22" },
    '"vendredi prochain" → prochain vendredi (22/01/2027, +7 jours car aujourd\'hui est vendredi)',
  );

  testerCas(
    "lundi prochain",
    { success: true, formatted: "2027-01-18" },
    '"lundi prochain" → prochain lundi (18/01/2027, +3 jours)',
  );

  testerCas(
    "mardi prochain",
    { success: true, formatted: "2027-01-19" },
    '"mardi prochain" → prochain mardi (19/01/2027, +4 jours)',
  );

  testerCas(
    "mercredi prochain",
    { success: true, formatted: "2027-01-20" },
    '"mercredi prochain" → prochain mercredi (20/01/2027, +5 jours)',
  );

  testerCas(
    "jeudi prochain",
    { success: true, formatted: "2027-01-21" },
    '"jeudi prochain" → prochain jeudi (21/01/2027, +6 jours)',
  );

  testerCas(
    "samedi prochain",
    { success: true, formatted: "2027-01-16" },
    '"samedi prochain" → prochain samedi (16/01/2027, +1 jour)',
  );

  testerCas(
    "dimanche prochain",
    { success: true, formatted: "2027-01-17" },
    '"dimanche prochain" → prochain dimanche (17/01/2027, +2 jours)',
  );
});

describe("parserDateNaturelle - offsets en jours", () => {
  testerCas(
    "+30j",
    { success: true, formatted: "2027-02-14" },
    '"+30j" → +30 jours (14/02/2027)',
  );

  testerCas(
    "+15j",
    { success: true, formatted: "2027-01-30" },
    '"+15j" → +15 jours (30/01/2027)',
  );

  testerCas(
    "-5j",
    { success: true, formatted: "2027-01-10" },
    '"-5j" → -5 jours (10/01/2027)',
  );

  testerCas(
    "+0j",
    { success: true, formatted: "2027-01-15" },
    '"+0j" → même jour',
  );

  testerCas(
    "-30j",
    { success: true, formatted: "2026-12-16" },
    '"-30j" → -30 jours (16/12/2026)',
  );
});

describe("parserDateNaturelle - offsets en mois", () => {
  testerCas(
    "+2m",
    { success: true, formatted: "2027-03-15" },
    '"+2m" → +2 mois (15/03/2027)',
  );

  testerCas(
    "-1m",
    { success: true, formatted: "2026-12-15" },
    '"-1m" → -1 mois (15/12/2026)',
  );

  testerCas(
    "+1m",
    { success: true, formatted: "2027-02-15" },
    '"+1m" → +1 mois (15/02/2027)',
  );

  testerCas(
    "-3m",
    { success: true, formatted: "2026-10-15" },
    '"-3m" → -3 mois (15/10/2026)',
  );

  testerCas(
    "+12m",
    { success: true, formatted: "2028-01-15" },
    '"+12m" → +12 mois (15/01/2028)',
  );
});

describe("parserDateNaturelle - offsets en années", () => {
  testerCas(
    "+1a",
    { success: true, formatted: "2028-01-15" },
    '"+1a" → +1 an (15/01/2028)',
  );

  testerCas(
    "-1a",
    { success: true, formatted: "2026-01-15" },
    '"-1a" → -1 an (15/01/2026)',
  );

  testerCas(
    "+2a",
    { success: true, formatted: "2029-01-15" },
    '"+2a" → +2 ans (15/01/2029)',
  );

  testerCas(
    "-2a",
    { success: true, formatted: "2025-01-15" },
    '"-2a" → -2 ans (15/01/2025)',
  );
});

describe("parserDateNaturelle - formats standards", () => {
  testerCas(
    "15/01/2027",
    { success: true, formatted: "2027-01-15" },
    '"15/01/2027" (DD/MM/YYYY) → 15 janvier 2027',
  );

  testerCas(
    "15-01-2027",
    { success: true, formatted: "2027-01-15" },
    '"15-01-2027" (DD-MM-YYYY) → 15 janvier 2027',
  );

  testerCas(
    "2027-01-15",
    { success: true, formatted: "2027-01-15" },
    '"2027-01-15" (YYYY-MM-DD ISO) → 15 janvier 2027',
  );

  testerCas(
    "1/1/2027",
    { success: true, formatted: "2027-01-01" },
    '"1/1/2027" (chiffres simples) → 1er janvier 2027',
  );

  testerCas(
    "31/12/2027",
    { success: true, formatted: "2027-12-31" },
    '"31/12/2027" → 31 décembre 2027',
  );
});

describe("parserDateNaturelle - cas invalides", () => {
  testerCas(
    "",
    { success: false, error: "Entrée invalide : chaîne attendue" },
    'chaîne vide → erreur',
  );

  testerCas(
    "   ",
    { success: false, error: "Entrée invalide : chaîne attendue" },
    'chaîne avec seulement des espaces → erreur',
  );

  testerCas(
    "n'importe quoi",
    { success: false, error: 'Format de date non reconnu : "n\'importe quoi"' },
    '"n\'importe quoi" → erreur format non reconnu',
  );

  testerCas(
    "32/13/2027",
    { success: false, error: 'Format de date non reconnu : "32/13/2027"' },
    '"32/13/2027" (jour/mois invalides) → erreur',
  );

  testerCas(
    "31/02/2027",
    { success: false, error: 'Format de date non reconnu : "31/02/2027"' },
    '"31/02/2027" (31 février n\'existe pas) → erreur',
  );

  testerCas(
    "2027-13-01",
    { success: false, error: 'Format de date non reconnu : "2027-13-01"' },
    '"2027-13-01" (mois 13 invalide) → erreur',
  );

  testerCas(
    "2027-02-30",
    { success: false, error: 'Format de date non reconnu : "2027-02-30"' },
    '"2027-02-30" (30 février n\'existe pas) → erreur',
  );

  testerCas(
    "prochain vendredi",
    { success: false, error: 'Format de date non reconnu : "prochain vendredi"' },
    '"prochain vendredi" (ordre inversé) → erreur',
  );

  testerCas(
    "vendredi passé",
    { success: false, error: 'Format de date non reconnu : "vendredi passé"' },
    '"vendredi passé" (non supporté) → erreur',
  );

  testerCas(
    "+30",
    { success: false, error: 'Format de date non reconnu : "+30"' },
    '"+30" (sans unité) → erreur',
  );

  testerCas(
    "30j",
    { success: false, error: 'Format de date non reconnu : "30j"' },
    '"30j" (sans signe) → erreur',
  );
});

describe("parserDateNaturelle - insensibilité à la casse et espaces", () => {
  testerCas(
    "AUJOURD'HUI",
    { success: true, formatted: "2027-01-15" },
    'majuscules "AUJOURD\'HUI" → fonctionne',
  );

  testerCas(
    "  demain  ",
    { success: true, formatted: "2027-01-16" },
    '"  demain  " (espaces autour) → fonctionne',
  );

  testerCas(
    "LUNDI PROCHAIN",
    { success: true, formatted: "2027-01-18" },
    '"LUNDI PROCHAIN" majuscules → fonctionne',
  );

  testerCas(
    " + 15 j ",
    { success: false, error: 'Format de date non reconnu : "+ 15 j"' },
    '" + 15 j " (espaces dans offset) → erreur (format strict)',
  );
});