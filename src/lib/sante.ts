// Sonde de sante /api/health (Phase 1, P1.7) : logique pure et testable,
// sans acces base ici (la route injecte la sonde PostgreSQL).

export type EtatVerification = "ok" | "indisponible";

export type ResultatSante = {
  statut: "ok" | "degrade";
  verifications: {
    base: EtatVerification;
  };
};

const DELAI_PAR_DEFAUT_MS = 2000;

async function avecDelai<T>(promesse: Promise<T>, delaiMs: number): Promise<T> {
  let minuteur: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promesse,
      new Promise<never>((_, rejeter) => {
        minuteur = setTimeout(() => rejeter(new Error("Delai de verification depasse")), delaiMs);
      }),
    ]);
  } finally {
    if (minuteur) clearTimeout(minuteur);
  }
}

export async function verifierSante(
  sondeBase: () => Promise<void>,
  delaiMs: number = DELAI_PAR_DEFAUT_MS,
): Promise<ResultatSante> {
  let base: EtatVerification = "ok";
  try {
    await avecDelai(sondeBase(), delaiMs);
  } catch {
    base = "indisponible";
  }

  return {
    statut: base === "ok" ? "ok" : "degrade",
    verifications: { base },
  };
}
