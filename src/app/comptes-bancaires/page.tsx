import Link from "next/link";
import { db } from "@/db";
import { comptesBancaires } from "@/db/schema-metier";
import CompteBancaireForm from "./compte-bancaire-form";

export const dynamic = "force-dynamic";

export default async function ComptesBancairesPage() {
  const liste = await db.select().from(comptesBancaires);

  return (
    <main>
      <h1>Comptes bancaires</h1>
      <p>
        Soldes saisis manuellement (aucune connexion bancaire automatique),
        utilisés par la <a href="/vigie-liquidite">vigie de liquidité</a>.
      </p>
      <table>
        <thead>
          <tr>
            <th>Nom</th>
            <th>IBAN (masqué)</th>
            <th>Compte de réserve</th>
            <th>Actif</th>
          </tr>
        </thead>
        <tbody>
          {liste.map((c) => (
            <tr key={c.id}>
              <td>
                <Link href={`/comptes-bancaires/${c.id}`}>{c.nom}</Link>
              </td>
              <td>{c.ibanMasque}</td>
              <td>{c.estCompteReserve ? "Oui" : "Non"}</td>
              <td>{c.actif ? "Oui" : "Non"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>Nouveau compte</h2>
      <CompteBancaireForm />
    </main>
  );
}
