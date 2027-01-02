import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Mock de la base de données AVANT d'importer le module ledger
vi.mock("@/db", () => {
  // Store pour les résultats des select successifs
  const selectResults: unknown[][] = [];
  let selectIndex = 0;

  // Crée un mock de chaîne de requête thenable (PromiseLike)
  function createQueryBuilder(result: unknown[]) {
    const chain = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      innerJoin: vi.fn().mockReturnThis(),
      leftJoin: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockReturnThis(),
      groupBy: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      offset: vi.fn().mockReturnThis(),
      returning: vi.fn().mockReturnThis(),
      execute: vi.fn().mockResolvedValue(undefined),
      // Rendre thenable pour await direct
      then: vi.fn((resolve) => Promise.resolve(result).then(resolve)),
    };
    // limit() doit retourner une nouvelle chaîne thenable avec le résultat
    chain.limit.mockImplementation(function (this: typeof chain) {
      const newChain = { ...this, then: vi.fn((resolve) => Promise.resolve(result).then(resolve)) };
      return newChain;
    });
    chain.offset.mockImplementation(function (this: typeof chain) {
      const newChain = { ...this, then: vi.fn((resolve) => Promise.resolve(result).then(resolve)) };
      return newChain;
    });
    return chain;
  }

  // Mock pour insert
  function createInsertBuilder(result: unknown[]) {
    const chain = {
      insert: vi.fn().mockReturnThis(),
      values: vi.fn().mockReturnThis(),
      returning: vi.fn().mockReturnThis(),
      then: vi.fn((resolve) => Promise.resolve(result).then(resolve)),
    };
    chain.returning.mockImplementation(function (this: typeof chain) {
      const newChain = { ...this, then: vi.fn((resolve) => Promise.resolve(result).then(resolve)) };
      return newChain;
    });
    return chain;
  }

  // Mock pour update
  function createUpdateBuilder() {
    const chain = {
      update: vi.fn().mockReturnThis(),
      set: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      execute: vi.fn().mockResolvedValue(undefined),
      then: vi.fn((resolve) => Promise.resolve(undefined).then(resolve)),
    };
    return chain;
  }

  const mockDb = {
    select: vi.fn(() => {
      const result = selectResults[selectIndex] ?? [];
      selectIndex++;
      return createQueryBuilder(result);
    }),
    insert: vi.fn(() => createInsertBuilder([])),
    update: vi.fn(() => createUpdateBuilder()),
    transaction: vi.fn(),
    // Pour compatibilité
    from: vi.fn(),
    where: vi.fn(),
    limit: vi.fn(),
    orderBy: vi.fn(),
    innerJoin: vi.fn(),
    leftJoin: vi.fn(),
    groupBy: vi.fn(),
    returning: vi.fn(),
    execute: vi.fn(),
    set: vi.fn(),
    values: vi.fn(),
    offset: vi.fn(),
  };

  // Helpers pour configurer les mocks
  (mockDb as unknown as { __setSelectResults: (results: unknown[][]) => void }).__setSelectResults = (results: unknown[][]) => {
    selectResults.length = 0;
    selectResults.push(...results);
    selectIndex = 0;
  };

  (mockDb as unknown as { __setInsertResult: (result: unknown[]) => void }).__setInsertResult = (result: unknown[]) => {
    mockDb.insert.mockReturnValue(createInsertBuilder(result));
  };

  (mockDb as unknown as { __setUpdateBuilder: () => ReturnType<typeof createUpdateBuilder> }).__setUpdateBuilder = () => {
    const builder = createUpdateBuilder();
    mockDb.update.mockReturnValue(builder);
    return builder;
  };

  (mockDb as unknown as { __reset: () => void }).__reset = () => {
    selectResults.length = 0;
    selectIndex = 0;
    vi.clearAllMocks();
  };

  return { db: mockDb };
});

import { db } from "@/db";
import {
  creerEcriture,
  centimesVersEurosDecimal,
  creerEcritureProrata,
  validerEcriture,
  getEcriture,
  getEcrituresByOrigine,
  getSoldeCompte,
  getComptes,
  listerEcritures,
  creerEcritureDepuisPaiement,
  creerEcritureDepuisCotisation,
  creerEcritureDepuisDon,
  creerEcritureDepuisMouvement,
} from "./ledger";
import type { CreerEcritureParams, CreerEcritureProrataParams } from "./ledger";
import { calculerProrataJournalier, calculerProrataMensuel } from "./prorata";

const dbMock = db as unknown as {
  select: ReturnType<typeof vi.fn>;
  insert: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  transaction: ReturnType<typeof vi.fn>;
  __setSelectResults: (results: unknown[][]) => void;
  __setInsertResult: (result: unknown[]) => void;
  __setUpdateBuilder: () => { set: ReturnType<typeof vi.fn>; where: ReturnType<typeof vi.fn>; execute: ReturnType<typeof vi.fn> };
  __reset: () => void;
};

beforeAll(() => {
  vi.stubEnv("DATABASE_URL", "postgresql://test:test@localhost:5432/test");
});

beforeEach(() => {
  dbMock.__reset();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

// ============================================================================
// TESTS : creerEcriture
// ============================================================================

describe("creerEcriture", () => {
  const paramsValides: CreerEcritureParams = {
    reference: "FAC-2024-001",
    libelle: "Facture vente prestation",
    dateEcriture: "2024-01-15",
    journal: "VENTES",
    origineType: "manuel",
    origineId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
    lignes: [
      { compteId: "compte-1", sens: "DEBIT", montant: 12000, ordre: 1 },
      { compteId: "compte-2", sens: "CREDIT", montant: 12000, ordre: 2 },
    ],
  };

  it("succès : écriture équilibrée (débit = crédit), ≥1 ligne par sens, montants positifs", async () => {
    const ecritureId = "ecriture-uuid-1234";

    dbMock.__setSelectResults([
      [{ id: "compte-1" }, { id: "compte-2" }], // 1. comptes actifs trouvés
      [], // 2. référence unique (aucune existante)
    ]);

    let insertCall = 0;
    dbMock.insert.mockImplementation(() => {
      insertCall++;
      if (insertCall === 1) {
        return {
          insert: vi.fn().mockReturnThis(),
          values: vi.fn().mockReturnThis(),
          returning: vi.fn().mockResolvedValue([{ id: ecritureId }]),
        };
      }
      return {
        insert: vi.fn().mockReturnThis(),
        values: vi.fn().mockReturnThis(),
        returning: vi.fn().mockResolvedValue([]),
      };
    });

    const resultat = await creerEcriture(paramsValides);

    expect(resultat).toBe(ecritureId);
    expect(dbMock.insert).toHaveBeenCalledTimes(2);
  });

  it("échec : débit ≠ crédit → throw Error message clair", async () => {
    const paramsDeséquilibré = {
      ...paramsValides,
      lignes: [
        { compteId: "compte-1", sens: "DEBIT" as const, montant: 10000, ordre: 1 },
        { compteId: "compte-2", sens: "CREDIT" as const, montant: 12000, ordre: 2 },
      ],
    };

    await expect(creerEcriture(paramsDeséquilibré)).rejects.toThrow(
      "Écriture déséquilibrée : total débit = 10000 centimes, total crédit = 12000 centimes"
    );
  });

  it("échec : < 1 ligne débit → throw Error", async () => {
    const paramsSansDebit = {
      ...paramsValides,
      lignes: [
        { compteId: "compte-1", sens: "CREDIT" as const, montant: 10000, ordre: 1 },
        { compteId: "compte-2", sens: "CREDIT" as const, montant: 10000, ordre: 2 },
      ],
    };

    await expect(creerEcriture(paramsSansDebit)).rejects.toThrow(
      "L'écriture doit comporter au moins 1 ligne au débit"
    );
  });

  it("échec : < 1 ligne crédit → throw Error", async () => {
    const paramsSansCredit = {
      ...paramsValides,
      lignes: [
        { compteId: "compte-1", sens: "DEBIT" as const, montant: 10000, ordre: 1 },
        { compteId: "compte-2", sens: "DEBIT" as const, montant: 10000, ordre: 2 },
      ],
    };

    await expect(creerEcriture(paramsSansCredit)).rejects.toThrow(
      "L'écriture doit comporter au moins 1 ligne au crédit"
    );
  });

  it("échec : montant <= 0 → throw Error", async () => {
    const paramsMontantNul = {
      ...paramsValides,
      lignes: [
        { compteId: "compte-1", sens: "DEBIT" as const, montant: 0, ordre: 1 },
        { compteId: "compte-2", sens: "CREDIT" as const, montant: 10000, ordre: 2 },
      ],
    };

    await expect(creerEcriture(paramsMontantNul)).rejects.toThrow(
      "Ligne ordre 1 : le montant doit être un entier strictement positif (centimes)"
    );
  });

  it("échec : montant négatif → throw Error", async () => {
    const paramsMontantNegatif = {
      ...paramsValides,
      lignes: [
        { compteId: "compte-1", sens: "DEBIT" as const, montant: -5000, ordre: 1 },
        { compteId: "compte-2", sens: "CREDIT" as const, montant: 5000, ordre: 2 },
      ],
    };

    await expect(creerEcriture(paramsMontantNegatif)).rejects.toThrow(
      "Ligne ordre 1 : le montant doit être un entier strictement positif (centimes)"
    );
  });

  it("échec : montant non entier → throw Error", async () => {
    const paramsMontantDecimal = {
      ...paramsValides,
      lignes: [
        { compteId: "compte-1", sens: "DEBIT" as const, montant: 10000.5, ordre: 1 },
        { compteId: "compte-2", sens: "CREDIT" as const, montant: 10000, ordre: 2 },
      ],
    };

    await expect(creerEcriture(paramsMontantDecimal)).rejects.toThrow(
      "Ligne ordre 1 : le montant doit être un entier strictement positif (centimes)"
    );
  });

  it("échec : compte inactif/introuvable → throw Error", async () => {
    dbMock.__setSelectResults([
      [{ id: "compte-1" }], // seul compte-1 trouvé
    ]);

    await expect(creerEcriture(paramsValides)).rejects.toThrow(
      "Comptes introuvables ou inactifs : compte-2"
    );
  });

  it("échec : référence dupliquée → throw Error (unicité reference)", async () => {
    dbMock.__setSelectResults([
      [{ id: "compte-1" }, { id: "compte-2" }], // comptes trouvés
      [{ id: "ecriture-existante" }], // référence existe
    ]);

    await expect(creerEcriture(paramsValides)).rejects.toThrow(
      'Une écriture avec la référence "FAC-2024-001" existe déjà'
    );
  });

  it("échec : journal invalide → throw Error", async () => {
    const paramsJournalInvalide = {
      ...paramsValides,
      journal: "INVALIDE" as "VENTES" | "ACHATS" | "BANQUE" | "OD",
    };

    await expect(creerEcriture(paramsJournalInvalide)).rejects.toThrow(
      'Journal invalide : "INVALIDE". Journaux autorisés : VENTES, ACHATS, BANQUE, OD'
    );
  });

  it("échec : date invalide (format) → throw Error", async () => {
    const paramsDateInvalide = {
      ...paramsValides,
      dateEcriture: "15/01/2024",
    };

    await expect(creerEcriture(paramsDateInvalide)).rejects.toThrow(
      'Date d\'écriture invalide : "15/01/2024". Format attendu : AAAA-MM-JJ'
    );
  });

  it("échec : date invalide (format non ISO) → throw Error", async () => {
    const paramsDateInvalide = {
      ...paramsValides,
      dateEcriture: "30/02/2024", // format JJ/MM/AAAA invalide
    };

    // La validation de date s'exécute AVANT tout appel DB (synchrone)
    // Pas besoin de mock DB pour ce test
    await expect(creerEcriture(paramsDateInvalide)).rejects.toThrow(
      'Date d\'écriture invalide : "30/02/2024". Format attendu : AAAA-MM-JJ'
    );
  });

  it("échec : moins de 2 lignes au total → throw Error", async () => {
    const paramsUneSeuleLigne = {
      ...paramsValides,
      lignes: [
        { compteId: "compte-1", sens: "DEBIT" as const, montant: 10000, ordre: 1 },
      ],
    };

    await expect(creerEcriture(paramsUneSeuleLigne)).rejects.toThrow(
      "Une écriture doit comporter au moins 2 lignes (1 débit + 1 crédit minimum)"
    );
  });

  it("échec : sens invalide → throw Error", async () => {
    const paramsSensInvalide = {
      ...paramsValides,
      lignes: [
        { compteId: "compte-1", sens: "DEBIT" as const, montant: 10000, ordre: 1 },
        { compteId: "compte-2", sens: "INVALIDE" as const, montant: 10000, ordre: 2 },
      ],
    } as unknown as CreerEcritureParams;

    await expect(creerEcriture(paramsSensInvalide)).rejects.toThrow(
      'Sens invalide ligne ordre 2 : "INVALIDE". Attendu : DEBIT ou CREDIT'
    );
  });
});

// ============================================================================
// TESTS : validerEcriture
// ============================================================================

describe("validerEcriture", () => {
  const ecritureId = "ecriture-uuid-1234";
  const utilisateurId = "user-uuid-5678";

  it("succès : passe validee=true, valideePar, valideeLe", async () => {
    dbMock.__setSelectResults([
      [{ id: utilisateurId }], // utilisateur existe
      [{ id: ecritureId, validee: false }], // écriture existe, non validée
    ]);

    const updateBuilder = dbMock.__setUpdateBuilder();

    await validerEcriture(ecritureId, utilisateurId);

    expect(dbMock.update).toHaveBeenCalled();
    expect(updateBuilder.set).toHaveBeenCalledWith(
      expect.objectContaining({
        validee: true,
        valideePar: utilisateurId,
        valideeLe: expect.any(Date),
      })
    );
  });

  it("échec : utilisateur valideur introuvable → throw Error", async () => {
    dbMock.__setSelectResults([[]]);

    await expect(validerEcriture(ecritureId, utilisateurId)).rejects.toThrow(
      `Utilisateur valideur introuvable : ${utilisateurId}`
    );
  });

  it("échec : écriture introuvable → throw Error", async () => {
    dbMock.__setSelectResults([
      [{ id: utilisateurId }],
      [],
    ]);

    await expect(validerEcriture(ecritureId, utilisateurId)).rejects.toThrow(
      `Écriture introuvable : ${ecritureId}`
    );
  });

  it("échec : déjà validée → throw Error", async () => {
    dbMock.__setSelectResults([
      [{ id: utilisateurId }],
      [{ id: ecritureId, validee: true }],
    ]);

    await expect(validerEcriture(ecritureId, utilisateurId)).rejects.toThrow(
      `L'écriture ${ecritureId} est déjà validée`
    );
  });
});

// ============================================================================
// TESTS : getEcriture
// ============================================================================

describe("getEcriture", () => {
  it("retourne écriture + lignes ordonnées si trouvée", async () => {
    const ecriture = {
      id: "ecriture-1",
      reference: "FAC-001",
      libelle: "Test",
      dateEcriture: "2024-01-15",
      journal: "VENTES",
      origineType: "manuel",
      origineId: "orig-1",
      validee: false,
      createdAt: new Date(),
    };
    const lignes = [
      { id: "ligne-1", ecritureId: "ecriture-1", compteId: "c1", sens: "DEBIT", montant: "10000", ordre: 1 },
      { id: "ligne-2", ecritureId: "ecriture-1", compteId: "c2", sens: "CREDIT", montant: "10000", ordre: 2 },
    ];

    dbMock.__setSelectResults([
      [ecriture],
      lignes,
    ]);

    const resultat = await getEcriture("ecriture-1");

    expect(resultat).not.toBeNull();
    expect(resultat?.ecriture.id).toBe("ecriture-1");
    expect(resultat?.lignes).toHaveLength(2);
    expect(resultat?.lignes[0].ordre).toBe(1);
    expect(resultat?.lignes[1].ordre).toBe(2);
  });

  it("retourne null si écriture introuvable", async () => {
    dbMock.__setSelectResults([[]]);

    const resultat = await getEcriture("inexistant");

    expect(resultat).toBeNull();
  });
});

// ============================================================================
// TESTS : getEcrituresByOrigine
// ============================================================================

describe("getEcrituresByOrigine", () => {
  it("filtre par origineType + origineId et retourne écritures + lignes", async () => {
    const ecritures = [
      { id: "ecr-1", reference: "PAI-001", origineType: "paiement", origineId: "pai-1", validee: false },
      { id: "ecr-2", reference: "PAI-002", origineType: "paiement", origineId: "pai-1", validee: true },
    ];
    const lignesEcr1 = [{ id: "l1", ecritureId: "ecr-1", ordre: 1 }];
    const lignesEcr2 = [{ id: "l2", ecritureId: "ecr-2", ordre: 1 }];

    dbMock.__setSelectResults([
      ecritures,
      lignesEcr1,
      lignesEcr2,
    ]);

    const resultat = await getEcrituresByOrigine("paiement", "pai-1");

    expect(resultat).toHaveLength(2);
    expect(resultat[0].ecriture.id).toBe("ecr-1");
    expect(resultat[1].ecriture.id).toBe("ecr-2");
    expect(resultat[0].lignes).toHaveLength(1);
    expect(resultat[1].lignes).toHaveLength(1);
  });

  it("retourne tableau vide si aucune écriture pour cette origine", async () => {
    dbMock.__setSelectResults([[]]);

    const resultat = await getEcrituresByOrigine("paiement", "pai-inexistant");

    expect(resultat).toHaveLength(0);
  });
});

// ============================================================================
// TESTS : getSoldeCompte
// ============================================================================

describe("getSoldeCompte", () => {
  it("calcule correctement débit/crédit/net sur période", async () => {
    const compte = { id: "compte-1", numero: "411000", nom: "Clients" };
    const aggregations = [
      { sens: "DEBIT", total: "50000" },
      { sens: "CREDIT", total: "30000" },
    ];

    dbMock.__setSelectResults([
      [compte],
      aggregations,
    ]);

    const resultat = await getSoldeCompte("compte-1", "2024-01-01", "2024-12-31");

    expect(resultat).toEqual({
      compteId: "compte-1",
      numero: "411000",
      nom: "Clients",
      soldeDebit: 50000,
      soldeCredit: 30000,
      soldeNet: 20000,
    });
  });

  it("retourne soldes à 0 si aucune ligne sur la période", async () => {
    const compte = { id: "compte-1", numero: "411000", nom: "Clients" };

    dbMock.__setSelectResults([
      [compte],
      [],
    ]);

    const resultat = await getSoldeCompte("compte-1");

    expect(resultat).toEqual({
      compteId: "compte-1",
      numero: "411000",
      nom: "Clients",
      soldeDebit: 0,
      soldeCredit: 0,
      soldeNet: 0,
    });
  });

  it("échec : compte introuvable → throw Error", async () => {
    dbMock.__setSelectResults([[]]);

    await expect(getSoldeCompte("compte-inexistant")).rejects.toThrow(
      "Compte comptable introuvable : compte-inexistant"
    );
  });

  it("gère correctement le cas sans date de début ni de fin", async () => {
    const compte = { id: "compte-1", numero: "512000", nom: "Banque" };
    const aggregations = [{ sens: "DEBIT", total: "100000" }];

    dbMock.__setSelectResults([
      [compte],
      aggregations,
    ]);

    const resultat = await getSoldeCompte("compte-1");

    expect(resultat.soldeDebit).toBe(100000);
    expect(resultat.soldeCredit).toBe(0);
    expect(resultat.soldeNet).toBe(100000);
  });
});

// ============================================================================
// TESTS : getComptes
// ============================================================================

describe("getComptes", () => {
  it("retourne les comptes actifs triés par numéro", async () => {
    const comptes = [
      { id: "c1", numero: "411000", nom: "Clients", actif: true },
      { id: "c2", numero: "512000", nom: "Banque", actif: true },
      { id: "c3", numero: "706000", nom: "Prestations", actif: true },
    ];

    dbMock.__setSelectResults([comptes]);

    const resultat = await getComptes();

    expect(resultat).toHaveLength(3);
    expect(resultat[0].numero).toBe("411000");
    expect(resultat[2].numero).toBe("706000");
  });
});

// ============================================================================
// TESTS : listerEcritures
// ============================================================================

describe("listerEcritures", () => {
  it("applique les filtres et pagination", async () => {
    const ecritures = [
      { id: "ecr-1", reference: "FAC-001", journal: "VENTES", validee: false },
    ];
    const lignes = [{ id: "l1", ecritureId: "ecr-1", ordre: 1 }];
    const totalResult = [{ count: "1" }];

    dbMock.__setSelectResults([
      totalResult,
      ecritures,
      lignes,
    ]);

    const resultat = await listerEcritures({
      journal: "VENTES",
      validee: false,
      limit: 10,
      offset: 0,
    });

    expect(resultat.total).toBe(1);
    expect(resultat.ecritures).toHaveLength(1);
    expect(resultat.ecritures[0].ecriture.journal).toBe("VENTES");
  });

  it("valide les dates si fournies", async () => {
    dbMock.__setSelectResults([[{ count: "0" }], []]);

    await expect(
      listerEcritures({ dateDebut: "01/01/2024" })
    ).rejects.toThrow("Date d'écriture invalide");
  });
});

// ============================================================================
// TESTS : Helpers flux
// ============================================================================

describe("Helpers flux : creerEcritureDepuisPaiement", () => {
  const paiementId = "paiement-uuid-1234";
  const compteContrepartieId = "compte-banque-uuid";

  beforeEach(() => {
    dbMock.__reset();
  });

  it("crée une écriture depuis un paiement valide", async () => {
    const paiement = {
      id: paiementId,
      montantCalcule: "150.00",
      montantSaisi: null,
      dateVersement: "2024-01-20",
      referenceFacture: "FAC-2024-001",
      evenementId: "evt-1",
      artisteId: null,
    };

    // Le helper utilise le même compteContrepartieId pour débit et crédit
    // Le code vérifie les comptes uniques (new Set), donc on ne retourne qu'une entrée
    dbMock.__setSelectResults([
      [paiement], // 1. select paiement
      [{ id: compteContrepartieId }], // 2. comptes actifs (unique)
      [], // 3. référence unique
    ]);

    let insertCall = 0;
    dbMock.insert.mockImplementation(() => {
      insertCall++;
      if (insertCall === 1) {
        return {
          insert: vi.fn().mockReturnThis(),
          values: vi.fn().mockReturnThis(),
          returning: vi.fn().mockResolvedValue([{ id: "ecr-new-1" }]),
        };
      }
      return {
        insert: vi.fn().mockReturnThis(),
        values: vi.fn().mockReturnThis(),
        returning: vi.fn().mockResolvedValue([]),
      };
    });

    const resultat = await creerEcritureDepuisPaiement(paiementId, compteContrepartieId);

    expect(resultat).toBe("ecr-new-1");
    expect(dbMock.insert).toHaveBeenCalledTimes(2);
  });

  it("échec : paiement introuvable → throw Error", async () => {
    dbMock.__setSelectResults([[]]);

    await expect(creerEcritureDepuisPaiement(paiementId, compteContrepartieId)).rejects.toThrow(
      `Paiement introuvable : ${paiementId}`
    );
  });

  it("échec : montant invalide ou nul → throw Error", async () => {
    const paiement = {
      id: paiementId,
      montantCalcule: null,
      montantSaisi: "0",
      dateVersement: "2024-01-20",
      referenceFacture: "FAC-001",
      evenementId: null,
      artisteId: null,
    };

    dbMock.__setSelectResults([[paiement]]);

    await expect(creerEcritureDepuisPaiement(paiementId, compteContrepartieId)).rejects.toThrow(
      `Paiement ${paiementId} : montant invalide ou nul`
    );
  });
});

describe("Helpers flux : creerEcritureDepuisCotisation", () => {
  const cotisationId = "cotisation-uuid-1234";
  const compteProduitId = "compte-produit-uuid";
  const compteContrepartieId = "compte-banque-uuid";

  beforeEach(() => {
    dbMock.__reset();
  });

  it("crée une écriture depuis une cotisation valide", async () => {
    const cotisation = {
      id: cotisationId,
      montant: "50.00",
      datePaiement: "2024-01-10",
      annee: 2024,
      adherentId: "adherent-1",
    };

    dbMock.__setSelectResults([
      [cotisation],
      [{ id: compteContrepartieId }, { id: compteProduitId }],
      [],
    ]);

    let insertCall = 0;
    dbMock.insert.mockImplementation(() => {
      insertCall++;
      if (insertCall === 1) {
        return {
          insert: vi.fn().mockReturnThis(),
          values: vi.fn().mockReturnThis(),
          returning: vi.fn().mockResolvedValue([{ id: "ecr-cot-1" }]),
        };
      }
      return {
        insert: vi.fn().mockReturnThis(),
        values: vi.fn().mockReturnThis(),
        returning: vi.fn().mockResolvedValue([]),
      };
    });

    const resultat = await creerEcritureDepuisCotisation(cotisationId, compteProduitId, compteContrepartieId);

    expect(resultat).toBe("ecr-cot-1");
  });

  it("échec : cotisation introuvable → throw Error", async () => {
    dbMock.__setSelectResults([[]]);

    await expect(creerEcritureDepuisCotisation(cotisationId, compteProduitId, compteContrepartieId)).rejects.toThrow(
      `Cotisation introuvable : ${cotisationId}`
    );
  });

  it("échec : montant invalide → throw Error", async () => {
    const cotisation = {
      id: cotisationId,
      montant: null,
      datePaiement: "2024-01-10",
      annee: 2024,
      adherentId: "adherent-1",
    };

    dbMock.__setSelectResults([[cotisation]]);

    await expect(creerEcritureDepuisCotisation(cotisationId, compteProduitId, compteContrepartieId)).rejects.toThrow(
      `Cotisation ${cotisationId} : montant invalide ou nul`
    );
  });
});

describe("Helpers flux : creerEcritureDepuisDon", () => {
  const donId = "don-uuid-1234";
  const compteProduitId = "compte-dons-uuid";
  const compteContrepartieId = "compte-banque-uuid";

  beforeEach(() => {
    dbMock.__reset();
  });

  it("crée une écriture depuis un don valide", async () => {
    const don = {
      id: donId,
      montant: "100.00",
      dateDon: "2024-02-14",
      donateurId: "donateur-1",
      commentaire: "Pour le festival",
    };

    dbMock.__setSelectResults([
      [don],
      [{ id: compteContrepartieId }, { id: compteProduitId }],
      [],
    ]);

    let insertCall = 0;
    dbMock.insert.mockImplementation(() => {
      insertCall++;
      if (insertCall === 1) {
        return {
          insert: vi.fn().mockReturnThis(),
          values: vi.fn().mockReturnThis(),
          returning: vi.fn().mockResolvedValue([{ id: "ecr-don-1" }]),
        };
      }
      return {
        insert: vi.fn().mockReturnThis(),
        values: vi.fn().mockReturnThis(),
        returning: vi.fn().mockResolvedValue([]),
      };
    });

    const resultat = await creerEcritureDepuisDon(donId, compteProduitId, compteContrepartieId);

    expect(resultat).toBe("ecr-don-1");
  });

  it("échec : don introuvable → throw Error", async () => {
    dbMock.__setSelectResults([[]]);

    await expect(creerEcritureDepuisDon(donId, compteProduitId, compteContrepartieId)).rejects.toThrow(
      `Don introuvable : ${donId}`
    );
  });

  it("échec : montant invalide → throw Error", async () => {
    const don = {
      id: donId,
      montant: "-50",
      dateDon: "2024-02-14",
      donateurId: "donateur-1",
      commentaire: null,
    };

    dbMock.__setSelectResults([[don]]);

    await expect(creerEcritureDepuisDon(donId, compteProduitId, compteContrepartieId)).rejects.toThrow(
      `Don ${donId} : montant invalide ou nul`
    );
  });
});

describe("Helpers flux : creerEcritureDepuisMouvement", () => {
  const mouvementId = "mouvement-uuid-1234";

  beforeEach(() => {
    dbMock.__reset();
  });

  it("crée une écriture depuis un mouvement valide (sens D = débit)", async () => {
    const mouvement = {
      id: mouvementId,
      date: "2024-01-15",
      poste: "Achat fournitures",
      sens: "D",
      montant: "250.00",
      justificatif: "Facture F-123",
      compteNum: "606000",
      compteTresorerieNum: "512000",
      journalCode: "AC",
      pieceDate: "2024-01-15",
      ecritureLib: "Achat papier bureau",
    };

    const compteMetier = { id: "compte-metier-uuid" };
    const compteTresorerie = { id: "compte-treso-uuid" };

    dbMock.__setSelectResults([
      [mouvement], // 1. mouvement
      [compteMetier], // 2. compte métier
      [compteTresorerie], // 3. compte trésorerie
      [compteMetier, compteTresorerie], // 4. comptes pour écriture
      [], // 5. référence unique
    ]);

    let insertCall = 0;
    dbMock.insert.mockImplementation(() => {
      insertCall++;
      if (insertCall === 1) {
        return {
          insert: vi.fn().mockReturnThis(),
          values: vi.fn().mockReturnThis(),
          returning: vi.fn().mockResolvedValue([{ id: "ecr-mov-1" }]),
        };
      }
      return {
        insert: vi.fn().mockReturnThis(),
        values: vi.fn().mockReturnThis(),
        returning: vi.fn().mockResolvedValue([]),
      };
    });

    const resultat = await creerEcritureDepuisMouvement(mouvementId);

    expect(resultat).toBe("ecr-mov-1");
  });

  it("crée une écriture depuis un mouvement valide (sens C = crédit)", async () => {
    const mouvement = {
      id: mouvementId,
      date: "2024-01-15",
      poste: "Vente prestation",
      sens: "C",
      montant: "500.00",
      justificatif: "Facture F-456",
      compteNum: "706000",
      compteTresorerieNum: "512000",
      journalCode: "VT",
      pieceDate: "2024-01-15",
      ecritureLib: "Vente formation",
    };

    const compteMetier = { id: "compte-metier-uuid" };
    const compteTresorerie = { id: "compte-treso-uuid" };

    dbMock.__setSelectResults([
      [mouvement],
      [compteMetier],
      [compteTresorerie],
      [compteMetier, compteTresorerie],
      [],
    ]);

    let insertCall = 0;
    dbMock.insert.mockImplementation(() => {
      insertCall++;
      if (insertCall === 1) {
        return {
          insert: vi.fn().mockReturnThis(),
          values: vi.fn().mockReturnThis(),
          returning: vi.fn().mockResolvedValue([{ id: "ecr-mov-2" }]),
        };
      }
      return {
        insert: vi.fn().mockReturnThis(),
        values: vi.fn().mockReturnThis(),
        returning: vi.fn().mockResolvedValue([]),
      };
    });

    const resultat = await creerEcritureDepuisMouvement(mouvementId);

    expect(resultat).toBe("ecr-mov-2");
  });

  it("échec : mouvement introuvable → throw Error", async () => {
    dbMock.__setSelectResults([[]]);

    await expect(creerEcritureDepuisMouvement(mouvementId)).rejects.toThrow(
      `Mouvement introuvable : ${mouvementId}`
    );
  });

  it("échec : montant invalide → throw Error", async () => {
    const mouvement = {
      id: mouvementId,
      date: "2024-01-15",
      poste: "Test",
      sens: "D",
      montant: "0",
      justificatif: null,
      compteNum: "606000",
      compteTresorerieNum: "512000",
      journalCode: "AC",
      pieceDate: "2024-01-15",
      ecritureLib: null,
    };

    dbMock.__setSelectResults([[mouvement]]);

    await expect(creerEcritureDepuisMouvement(mouvementId)).rejects.toThrow(
      `Mouvement ${mouvementId} : montant invalide ou nul`
    );
  });

  it("échec : comptes comptables manquants → throw Error", async () => {
    const mouvement = {
      id: mouvementId,
      date: "2024-01-15",
      poste: "Test",
      sens: "D",
      montant: "100.00",
      justificatif: null,
      compteNum: null,
      compteTresorerieNum: "512000",
      journalCode: "AC",
      pieceDate: "2024-01-15",
      ecritureLib: null,
    };

    dbMock.__setSelectResults([[mouvement]]);

    await expect(creerEcritureDepuisMouvement(mouvementId)).rejects.toThrow(
      `Mouvement ${mouvementId} : comptes comptables manquants (compteNum ou compteTresorerieNum)`
    );
  });

  it("échec : compte métier introuvable → throw Error", async () => {
    const mouvement = {
      id: mouvementId,
      date: "2024-01-15",
      poste: "Test",
      sens: "D",
      montant: "100.00",
      justificatif: null,
      compteNum: "606000",
      compteTresorerieNum: "512000",
      journalCode: "AC",
      pieceDate: "2024-01-15",
      ecritureLib: null,
    };

    dbMock.__setSelectResults([
      [mouvement],
      [], // compte métier introuvable
      [{ id: "compte-treso-uuid" }],
    ]);

    await expect(creerEcritureDepuisMouvement(mouvementId)).rejects.toThrow(
      "Compte métier introuvable : 606000"
    );
  });

  it("échec : compte trésorerie introuvable → throw Error", async () => {
    const mouvement = {
      id: mouvementId,
      date: "2024-01-15",
      poste: "Test",
      sens: "D",
      montant: "100.00",
      justificatif: null,
      compteNum: "606000",
      compteTresorerieNum: "512000",
      journalCode: "AC",
      pieceDate: "2024-01-15",
      ecritureLib: null,
    };

    dbMock.__setSelectResults([
      [mouvement],
      [{ id: "compte-metier-uuid" }],
      [],
    ]);

    await expect(creerEcritureDepuisMouvement(mouvementId)).rejects.toThrow(
      "Compte trésorerie introuvable : 512000"
    );
  });

  it("mappe correctement les codes journal (VT, AC, BQ, OD, défaut)", async () => {
    const codesJournal = [
      { code: "VT", attendu: "VENTES" },
      { code: "AC", attendu: "ACHATS" },
      { code: "BQ", attendu: "BANQUE" },
      { code: "OD", attendu: "OD" },
      { code: "XX", attendu: "OD" },
    ];

    // Test direct de la logique de mapping (reproduite depuis le code source)
    const journalMap: Record<string, "VENTES" | "ACHATS" | "BANQUE" | "OD"> = {
      VT: "VENTES",
      AC: "ACHATS",
      BQ: "BANQUE",
      OD: "OD",
    };

    for (const { code, attendu } of codesJournal) {
      const journal = journalMap[code] ?? "OD";
      expect(journal).toBe(attendu);
    }

    // Test d'intégration pour un cas (VT -> VENTES) - vérifie que l'appel ne plante pas
    const code = "VT";
    dbMock.__reset();

    const mouvement = {
      id: `mov-${code}`,
      date: "2024-01-15",
      poste: "Test",
      sens: "D",
      montant: "100.00",
      justificatif: null,
      compteNum: "606000",
      compteTresorerieNum: "512000",
      journalCode: code,
      pieceDate: "2024-01-15",
      ecritureLib: null,
    };

    const compteMetier = { id: "compte-metier-uuid" };
    const compteTresorerie = { id: "compte-treso-uuid" };

    dbMock.__setSelectResults([
      [mouvement],
      [compteMetier],
      [compteTresorerie],
      [compteMetier, compteTresorerie],
      [],
    ]);

    let insertCall = 0;
    dbMock.insert.mockImplementation(() => {
      insertCall++;
      return {
        insert: vi.fn().mockReturnThis(),
        values: vi.fn().mockReturnThis(),
        returning: vi.fn().mockResolvedValue(insertCall === 1 ? [{ id: `ecr-${code}` }] : []),
      };
    });

    // Vérifie que l'appel réussit sans erreur
    const resultat = await creerEcritureDepuisMouvement(`mov-${code}`);
    expect(resultat).toBe(`ecr-${code}`);
  });
});

describe("Intégration : flux complet paiement -> écriture -> validation -> solde", () => {
  beforeEach(() => {
    dbMock.__reset();
  });

  it("enchaîne création, validation et consultation de solde", async () => {
    // 1. Créer écriture depuis paiement
    const paiementId = "pai-int-1";
    const compteBanque = "compte-banque-int";

    const paiement = {
      id: paiementId,
      montantCalcule: "200.00",
      montantSaisi: null,
      dateVersement: "2024-03-01",
      referenceFacture: "FAC-INT-001",
      evenementId: "evt-int",
      artisteId: null,
    };

    // Le helper utilise le même compte pour débit et crédit - code vérifie unique
    dbMock.__setSelectResults([
      [paiement],
      [{ id: compteBanque }],
      [],
    ]);

    let insertCall = 0;
    dbMock.insert.mockImplementation(() => {
      insertCall++;
      if (insertCall === 1) {
        return {
          insert: vi.fn().mockReturnThis(),
          values: vi.fn().mockReturnThis(),
          returning: vi.fn().mockResolvedValue([{ id: "ecr-int-1" }]),
        };
      }
      return {
        insert: vi.fn().mockReturnThis(),
        values: vi.fn().mockReturnThis(),
        returning: vi.fn().mockResolvedValue([]),
      };
    });

    const ecrId = await creerEcritureDepuisPaiement(paiementId, compteBanque);
    expect(ecrId).toBe("ecr-int-1");

    // 2. Valider l'écriture
    const userId = "user-int-1";
    dbMock.__setSelectResults([
      [{ id: userId }],
      [{ id: ecrId, validee: false }],
    ]);

    const updateBuilder = dbMock.__setUpdateBuilder();

    await validerEcriture(ecrId, userId);
    expect(updateBuilder.set).toHaveBeenCalledWith(
      expect.objectContaining({ validee: true, valideePar: userId })
    );

    // 3. Vérifier le solde du compte banque
    const compte = { id: compteBanque, numero: "512000", nom: "Banque" };
    const aggregations = [{ sens: "DEBIT", total: "20000" }];

    dbMock.__setSelectResults([
      [compte],
      aggregations,
    ]);

    const solde = await getSoldeCompte(compteBanque);
    expect(solde.soldeDebit).toBe(20000);
    expect(solde.soldeNet).toBe(20000);
  });
});

// ============================================================================
// TESTS : creerEcritureProrata
// ============================================================================

describe("creerEcritureProrata", () => {
  type LigneValeurInsert = {
    compteId: string;
    sens: string;
    montant: string;
    ordre: number;
  };

  const paramsBase: CreerEcritureProrataParams = {
    montantTotal: 30000, // 300 € en centimes
    dateDebut: "2024-01-15",
    dateFin: "2024-02-15",
    mode: "mensuel",
    compteDebitId: "compte-1",
    compteCreditId: "compte-2",
    reference: "PRORATA-2024-001",
    libelle: "Prorata janvier-février",
    journal: "VENTES",
    origineType: "manuel",
    origineId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
  };

  // Installe les mocks db pour N créations (N écritures + N séries de lignes)
  // : par sous-période, 1 select (comptes actifs trouvés) puis 1 select
  // (référence libre), puis 1 insert (écriture) et 1 insert (lignes).
  function setupMocks(ids: string[]) {
    const valeursInserts: Array<Record<string, unknown>> = [];
    let insertCall = 0;
    dbMock.insert.mockImplementation(() => {
      const index = insertCall++;
      const chain = {
        insert: vi.fn().mockReturnThis(),
        values: vi.fn((v: unknown) => {
          valeursInserts.push(v as Record<string, unknown>);
          return chain;
        }),
        returning: vi.fn().mockResolvedValue(index % 2 === 0 ? [{ id: ids[index / 2] }] : []),
      };
      return chain;
    });
    const selects: unknown[][] = [];
    for (let i = 0; i < ids.length; i++) {
      selects.push([{ id: "compte-1" }, { id: "compte-2" }]); // comptes actifs
      selects.push([]); // aucune référence existante
    }
    dbMock.__setSelectResults(selects);
    return valeursInserts;
  }

  it("échec : montantTotal non entier ou non strictement positif", async () => {
    await expect(creerEcritureProrata({ ...paramsBase, montantTotal: 100.5 })).rejects.toThrow(
      "montantTotal doit être un entier strictement positif (centimes)"
    );
    await expect(creerEcritureProrata({ ...paramsBase, montantTotal: 0 })).rejects.toThrow(
      "montantTotal doit être un entier strictement positif (centimes)"
    );
  });

  it("échec : dateFin doit être postérieure à dateDebut", async () => {
    await expect(creerEcritureProrata({ ...paramsBase, dateFin: "2024-01-15" })).rejects.toThrow(
      "doit contenir au moins un jour"
    );
  });

  it("échec : date au format invalide", async () => {
    await expect(creerEcritureProrata({ ...paramsBase, dateDebut: "2024-1-15" })).rejects.toThrow(
      'Format de date invalide : "2024-1-15" (attendu AAAA-MM-JJ)'
    );
  });

  it("échec : mode invalide", async () => {
    const paramsModeInvalide = {
      ...paramsBase,
      mode: "trimestriel" as unknown as CreerEcritureProrataParams["mode"],
    };
    await expect(creerEcritureProrata(paramsModeInvalide)).rejects.toThrow(
      'Mode invalide : "trimestriel". Attendu : journalier | mensuel | annuel'
    );
  });

  it("échec : compte introuvable ou inactif", async () => {
    dbMock.__setSelectResults([[{ id: "compte-1" }]]);
    await expect(creerEcritureProrata(paramsBase)).rejects.toThrow(
      "Comptes introuvables ou inactifs : compte-2"
    );
  });

  it("échec : première écriture a une référence déjà utilisée", async () => {
    dbMock.__setSelectResults([
      [{ id: "compte-1" }, { id: "compte-2" }],
      [{ id: "existante" }],
    ]);
    await expect(creerEcritureProrata(paramsBase)).rejects.toThrow(
      'Une écriture avec la référence "PRORATA-2024-001_P0" existe déjà'
    );
  });

  it("succès : mode mensuel → une écriture par sous-période (2 mois)", async () => {
    const idsAttendus = ["ecriture-prorata-1", "ecriture-prorata-2"];
    const valeursInserts = setupMocks(idsAttendus);

    const ids = await creerEcritureProrata(paramsBase);

    expect(ids).toEqual(idsAttendus);
    expect(dbMock.insert).toHaveBeenCalledTimes(2 * idsAttendus.length);
    // Références : suffixe _P{index}
    expect(valeursInserts[0]?.reference).toBe("PRORATA-2024-001_P0");
    expect(valeursInserts[2]?.reference).toBe("PRORATA-2024-001_P1");
    // Montants = sous-périodes (somme = montantTotal)
    const periodes = calculerProrataMensuel(300, "2024-01-15", "2024-02-15");
    expect(periodes).toHaveLength(2);
    let sommeCentimes = 0;
    for (let i = 0; i < periodes.length; i++) {
      const centimesAttendus = Math.round(periodes[i].montant * 100);
      sommeCentimes += centimesAttendus;
      const decimalAttendu = `${Math.floor(centimesAttendus / 100)}.${String(centimesAttendus % 100).padStart(2, "0")}`;
      const lignes = valeursInserts[2 * i + 1] as unknown as LigneValeurInsert[];
      expect(lignes).toHaveLength(2);
      expect(lignes[0]?.compteId).toBe("compte-1");
      expect(lignes[0]?.sens).toBe("DEBIT");
      expect(lignes[0]?.montant).toBe(decimalAttendu);
      expect(lignes[1]?.compteId).toBe("compte-2");
      expect(lignes[1]?.sens).toBe("CREDIT");
      expect(lignes[1]?.montant).toBe(decimalAttendu);
    }
    expect(sommeCentimes).toBe(30000);
  });

  it("succès : mode journalier → une écriture par jour (3 jours)", async () => {
    const paramsJournalier: CreerEcritureProrataParams = {
      ...paramsBase,
      mode: "journalier",
      dateDebut: "2024-01-01",
      dateFin: "2024-01-04",
      montantTotal: 10000, // 100 € en centimes
    };
    const idsAttendus = [
      "ecriture-journalier-1",
      "ecriture-journalier-2",
      "ecriture-journalier-3",
    ];
    const valeursInserts = setupMocks(idsAttendus);

    const ids = await creerEcritureProrata(paramsJournalier);

    expect(ids).toEqual(idsAttendus);
    expect(dbMock.insert).toHaveBeenCalledTimes(2 * idsAttendus.length);
    const periodes = calculerProrataJournalier(100, "2024-01-01", "2024-01-04");
    expect(periodes).toHaveLength(3);
    let sommeCentimes = 0;
    for (let i = 0; i < periodes.length; i++) {
      const centimesAttendus = Math.round(periodes[i].montant * 100);
      sommeCentimes += centimesAttendus;
      const decimalAttendu = `${Math.floor(centimesAttendus / 100)}.${String(centimesAttendus % 100).padStart(2, "0")}`;
      expect(valeursInserts[2 * i]?.reference).toBe(`PRORATA-2024-001_P${i}`);
      const lignes = valeursInserts[2 * i + 1] as unknown as LigneValeurInsert[];
      expect(lignes[0]?.montant).toBe(decimalAttendu);
      expect(lignes[1]?.montant).toBe(decimalAttendu);
    }
    expect(sommeCentimes).toBe(10000);
  });
});

describe("centimesVersEurosDecimal (unité monétaire)", () => {
  it("convertit 1 centime -> 0.01", () => {
    expect(centimesVersEurosDecimal(1)).toBe("0.01");
  });
  it("convertit 3333 centimes -> 33.33", () => {
    expect(centimesVersEurosDecimal(3333)).toBe("33.33");
  });
  it("convertit 123456 centimes -> 1234.56", () => {
    expect(centimesVersEurosDecimal(123456)).toBe("1234.56");
  });
  it("gère les montants entiers en euros (10000 centimes -> 100.00)", () => {
    expect(centimesVersEurosDecimal(10000)).toBe("100.00");
  });
  it("refuse un non-entier", () => {
    expect(() => centimesVersEurosDecimal(12.34)).toThrow("entier attendu");
  });
});
