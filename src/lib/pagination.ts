import { z } from "zod";

export const LIMITE_PAGINATION_MAX = 200;

export type PaginationResultat =
  | { mode: "tout" }
  | { mode: "page"; page: number; limit: number; offset: number };

const paginationSchema = z.object({
  page: z.coerce.number().int().min(1, "La page doit être >= 1").default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1, "La limite doit être >= 1")
    .max(LIMITE_PAGINATION_MAX, `La limite doit être <= ${LIMITE_PAGINATION_MAX}`),
});

/**
 * Lit les paramètres de pagination depuis les query params.
 * - `limit` absent : comportement rétro-compatible (tout retourner).
 * - `limit` présent : pagination activée, `page` défaut 1, `limit` bornée 1-200.
 */
export function lirePagination(
  searchParams: URLSearchParams,
): { ok: true; pagination: PaginationResultat } | { ok: false; erreur: string } {
  const limitBrut = searchParams.get("limit");
  if (limitBrut === null) {
    return { ok: true, pagination: { mode: "tout" } };
  }

  const pageBrut = searchParams.get("page");
  const resultat = paginationSchema.safeParse({
    page: pageBrut ?? undefined,
    limit: limitBrut,
  });

  if (!resultat.success) {
    return {
      ok: false,
      erreur: resultat.error.issues.map((i) => i.message).join(", "),
    };
  }

  const { page, limit } = resultat.data;
  return {
    ok: true,
    pagination: { mode: "page", page, limit, offset: (page - 1) * limit },
  };
}
