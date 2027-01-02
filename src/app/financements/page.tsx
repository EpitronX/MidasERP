import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { financements } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { Button, Panel, StatusPill } from "@/components/ui";
import type { StatutPillVariant } from "@/components/ui";

export const dynamic = "force-dynamic";

function variantStatutFinancement(statut: string): StatutPillVariant {
  const s = statut.trim().toLowerCase();
  if (["obtenu", "accorde", "accordé", "accepte", "accepté", "validé", "valide", "verse", "versé"].includes(s)) {
    return "ok";
  }
  if (["refuse", "refusé", "rejete", "rejeté", "abandonne", "abandonné"].includes(s)) {
    return "bad";
  }
  if (["annule", "annulé"].includes(s)) {
    return "annule";
  }
  if (["en_cours", "en cours", "instruction", "déposé", "depose"].includes(s)) {
    return "warn";
  }
  return "attente";
}

export default async function FinancementsPage() {
  // Garde de rôle (défense en profondeur, même principe que /pilotage) :
  // la MATRICE est deny-by-default. Placée AVANT toute requête DB.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (
    !session ||
    !estAutorise(session.role as Role, "financements", "lecture")
  ) {
    redirect("/");
  }

  const peutEcrire = estAutorise(session.role as Role, "financements", "ecriture");

  const liste = await db.select().from(financements);

  return (
    <main>
      <Panel
        cut
        title="Financements"
        actions={
          peutEcrire ? (
            <Button href="/financements/nouveau" variant="ghost" size="sm">
              Nouveau financement
            </Button>
          ) : undefined
        }
      >
        <table>
          <thead>
            <tr>
              <th>Organisme</th>
              <th>Demandé</th>
              <th>Obtenu</th>
              <th>Statut</th>
            </tr>
          </thead>
          <tbody>
            {liste.length === 0 && (
              <tr>
                <td colSpan={4}>Aucun financement pour le moment.</td>
              </tr>
            )}
            {liste.map((financement) => (
              <tr key={financement.id}>
                <td>
                  <Link href={`/financements/${financement.id}`}>
                    {financement.organisme}
                  </Link>
                </td>
                <td data-openreplay-obscured>{financement.montantDemande} €</td>
                <td data-openreplay-obscured>{financement.montantObtenu} €</td>
                <td>
                  <StatusPill variant={variantStatutFinancement(financement.statut)}>
                    {financement.statut}
                  </StatusPill>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </main>
  );
}
