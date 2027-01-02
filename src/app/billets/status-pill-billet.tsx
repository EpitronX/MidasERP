import { StatusPill, type StatutPillVariant } from "@/components/ui";

const VARIANT_PAR_STATUT: Record<string, { variant: StatutPillVariant; libelle: string }> = {
  confirme: { variant: "confirme", libelle: "Confirmé" },
  liste_attente: { variant: "attente", libelle: "Liste d'attente" },
  annule: { variant: "annule", libelle: "Annulé" },
  rembourse: { variant: "warn", libelle: "Remboursé" },
};

export function StatusPillBillet({ statut }: { statut: string }) {
  const config = VARIANT_PAR_STATUT[statut] ?? { variant: "attente" as const, libelle: statut };
  return <StatusPill variant={config.variant}>{config.libelle}</StatusPill>;
}
