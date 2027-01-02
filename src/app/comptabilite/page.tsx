import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import {
  getComptes,
  listerEcritures,
  type CompteComptable,
  type EcritureAvecLignes,
  type ListEcrituresFilters,
} from "@/lib/ledger";
import { Panel, StatusPill } from "@/components/ui";

export const dynamic = "force-dynamic";

const LIMITE_PAR_PAGE = 20;

function formaterEuros(valeur: string | number | null | undefined): string {
  if (valeur === null || valeur === undefined || valeur === "") return "—";
  const nombre = typeof valeur === "number" ? valeur : Number(valeur);
  if (!Number.isFinite(nombre)) return "—";
  return (
    nombre.toLocaleString("fr-FR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) + " €"
  );
}

function formaterDateFr(date: string | null | undefined): string {
  if (!date) return "—";
  const d = new Date(`${date}T00:00:00`);
  if (Number.isNaN(d.getTime())) return date;
  return d.toLocaleDateString("fr-FR");
}

function formaterDateHeureFr(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("fr-FR");
}

function libelleJournal(journal: string): string {
  const libelles: Record<string, string> = {
    VENTES: "Ventes",
    ACHATS: "Achats",
    BANQUE: "Banque",
    OD: "Opérations diverses",
  };
  return libelles[journal] ?? journal;
}

function libelleOrigine(origineType: string): string {
  const libelles: Record<string, string> = {
    paiement: "Paiement",
    cotisation: "Cotisation",
    don: "Don",
    mouvement: "Mouvement",
    manuel: "Manuel",
  };
  return libelles[origineType] ?? origineType;
}

function libelleTypeCompte(type: string): string {
  const libelles: Record<string, string> = {
    ACTIF: "Actif",
    PASSIF: "Passif",
    PRODUIT: "Produit",
    CHARGE: "Charge",
  };
  return libelles[type] ?? type;
}

function libelleSensNormal(sens: string): string {
  return sens === "DEBIT" ? "Débit" : sens === "CREDIT" ? "Crédit" : sens;
}

function parseBooleanParam(valeur: string | undefined): boolean | undefined {
  if (valeur === "true") return true;
  if (valeur === "false") return false;
  return undefined;
}

function parseEntierPositif(valeur: string | undefined, defaut: number): number {
  if (!valeur) return defaut;
  const n = Number.parseInt(valeur, 10);
  if (!Number.isFinite(n) || n < 0) return defaut;
  return n;
}

function construireHrefComptabilite(params: {
  dateDebut?: string;
  dateFin?: string;
  journal?: string;
  origineType?: string;
  validee?: string;
  offset?: number;
}): string {
  const search = new URLSearchParams();
  if (params.dateDebut) search.set("dateDebut", params.dateDebut);
  if (params.dateFin) search.set("dateFin", params.dateFin);
  if (params.journal) search.set("journal", params.journal);
  if (params.origineType) search.set("origineType", params.origineType);
  if (params.validee) search.set("validee", params.validee);
  if (params.offset && params.offset > 0) search.set("offset", String(params.offset));
  const query = search.toString();
  return query ? `/comptabilite?${query}` : "/comptabilite";
}

type SearchParams = {
  dateDebut?: string;
  dateFin?: string;
  journal?: string;
  origineType?: string;
  validee?: string;
  offset?: string;
};

export default async function ComptabilitePage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const magasinCookies = await cookies();
  const session = verifierJetonSession(magasinCookies.get("session")?.value ?? "");

  // Défense en profondeur (deny-by-default) : lecture comptabilité réservée aux rôles autorisés.
  if (
    !session ||
    !estAutorise(session.role as Role, "ecrituresComptables", "lecture")
  ) {
    redirect("/");
  }

  const params = await searchParams;
  const dateDebut = params.dateDebut?.trim() || undefined;
  const dateFin = params.dateFin?.trim() || undefined;
  const journalBrut = params.journal?.trim() || undefined;
  const origineTypeBrut = params.origineType?.trim() || undefined;
  const valideeParam = params.validee?.trim() || undefined;
  const offset = parseEntierPositif(params.offset, 0);

  const journauxAutorises = new Set(["VENTES", "ACHATS", "BANQUE", "OD"]);
  const originesAutorisees = new Set(["paiement", "cotisation", "don", "mouvement", "manuel"]);
  const journal = journalBrut && journauxAutorises.has(journalBrut)
    ? (journalBrut as ListEcrituresFilters["journal"])
    : undefined;
  const origineType = origineTypeBrut && originesAutorisees.has(origineTypeBrut)
    ? (origineTypeBrut as ListEcrituresFilters["origineType"])
    : undefined;

  const filtres: ListEcrituresFilters = {
    dateDebut,
    dateFin,
    journal,
    origineType,
    validee: parseBooleanParam(valideeParam),
    limit: LIMITE_PAR_PAGE,
    offset,
  };

  let comptes: CompteComptable[] = [];
  let ecritures: EcritureAvecLignes[] = [];
  let total = 0;
  let erreurChargement: string | null = null;

  try {
    const [comptesResult, ecrituresResult] = await Promise.all([
      getComptes(),
      listerEcritures(filtres),
    ]);
    comptes = comptesResult;
    ecritures = ecrituresResult.ecritures;
    total = ecrituresResult.total;
  } catch (erreur) {
    erreurChargement =
      erreur instanceof Error && erreur.message
        ? `Impossible de charger la comptabilité : ${erreur.message}`
        : "Impossible de charger la comptabilité pour le moment.";
  }

  const comptesParId = new Map(comptes.map((compte) => [compte.id, compte]));
  const peutEcrireComptabilite = estAutorise(
    session.role as Role,
    "ecrituresComptables",
    "ecriture"
  );

  const pageCourante = Math.floor(offset / LIMITE_PAR_PAGE) + 1;
  const totalPages = Math.max(1, Math.ceil(total / LIMITE_PAR_PAGE));
  const offsetPrecedent = Math.max(0, offset - LIMITE_PAR_PAGE);
  const offsetSuivant = offset + LIMITE_PAR_PAGE;
  const aPrecedent = offset > 0;
  const aSuivant = offsetSuivant < total;

  return (
    <main>
      <h1>Comptabilité</h1>
      <p>
        Consultation du plan comptable et du grand livre (écritures). Cette page est en lecture
        seule.
        {!peutEcrireComptabilite ? " Votre rôle autorise uniquement la consultation." : ""}
      </p>

      {erreurChargement ? (
        <p role="alert">{erreurChargement}</p>
      ) : null}

      <Panel cut title="Comptes comptables">
        <p>{comptes.length} compte{comptes.length > 1 ? "s" : ""} actif{comptes.length > 1 ? "s" : ""}.</p>
        {comptes.length === 0 ? (
          <p>Aucun compte comptable actif pour le moment.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table>
              <thead>
                <tr>
                  <th>Numéro</th>
                  <th>Nom</th>
                  <th>Type</th>
                  <th>Sens normal</th>
                </tr>
              </thead>
              <tbody>
                {comptes.map((compte) => (
                  <tr key={compte.id}>
                    <td>{compte.numero}</td>
                    <td>{compte.nom}</td>
                    <td>{libelleTypeCompte(compte.type)}</td>
                    <td>{libelleSensNormal(compte.sensNormal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <div style={{ height: "1rem" }} />

      <Panel cut title="Écritures comptables">
        <form method="get" action="/comptabilite">
          <fieldset>
            <legend>Filtres</legend>
            <label>
              Date de début
              <input type="date" name="dateDebut" defaultValue={dateDebut ?? ""} />
            </label>{" "}
            <label>
              Date de fin
              <input type="date" name="dateFin" defaultValue={dateFin ?? ""} />
            </label>{" "}
            <label>
              Journal
              <select name="journal" defaultValue={journal ?? ""}>
                <option value="">Tous</option>
                <option value="VENTES">Ventes</option>
                <option value="ACHATS">Achats</option>
                <option value="BANQUE">Banque</option>
                <option value="OD">Opérations diverses</option>
              </select>
            </label>{" "}
            <label>
              Origine
              <select name="origineType" defaultValue={origineType ?? ""}>
                <option value="">Toutes</option>
                <option value="paiement">Paiement</option>
                <option value="cotisation">Cotisation</option>
                <option value="don">Don</option>
                <option value="mouvement">Mouvement</option>
                <option value="manuel">Manuel</option>
              </select>
            </label>{" "}
            <label>
              Validation
              <select name="validee" defaultValue={valideeParam ?? ""}>
                <option value="">Toutes</option>
                <option value="true">Validées</option>
                <option value="false">Non validées</option>
              </select>
            </label>{" "}
            <button type="submit" className="btn-ghost btn-sm cut-xs">Filtrer</button>{" "}
            <Link className="btn-ghost btn-sm cut-xs" href="/comptabilite">Réinitialiser</Link>
          </fieldset>
        </form>

        <p>
          {total} écriture{total > 1 ? "s" : ""} au total
          {total > 0 ? ` — page ${pageCourante} sur ${totalPages}` : ""}.
        </p>

        {!erreurChargement && ecritures.length === 0 ? (
          <p>Aucune écriture comptable ne correspond à ces critères.</p>
        ) : null}

        {!erreurChargement && ecritures.length > 0 ? (
          <div style={{ overflowX: "auto" }}>
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Référence</th>
                  <th>Libellé</th>
                  <th>Journal</th>
                  <th>Origine</th>
                  <th>Statut</th>
                  <th>Lignes (débit / crédit)</th>
                </tr>
              </thead>
              <tbody>
                {ecritures.map(({ ecriture, lignes }) => {
                  const totalDebit = lignes
                    .filter((l) => l.sens === "DEBIT")
                    .reduce((sum, l) => sum + Number(l.montant ?? 0), 0);
                  const totalCredit = lignes
                    .filter((l) => l.sens === "CREDIT")
                    .reduce((sum, l) => sum + Number(l.montant ?? 0), 0);
                  return (
                    <tr key={ecriture.id}>
                      <td>{formaterDateFr(ecriture.dateEcriture)}</td>
                      <td>{ecriture.reference}</td>
                      <td>{ecriture.libelle}</td>
                      <td>{libelleJournal(ecriture.journal)}</td>
                      <td>
                        {libelleOrigine(ecriture.origineType)}
                        {ecriture.origineId ? (
                          <span title={ecriture.origineId}> (réf. {ecriture.origineId.slice(0, 8)})</span>
                        ) : null}
                      </td>
                      <td>
                        {ecriture.validee ? (
                          <StatusPill
                            variant="ok"
                            title={ecriture.valideeLe ? `Validée le ${formaterDateHeureFr(ecriture.valideeLe)}` : "Validée"}
                          >
                            Validée
                          </StatusPill>
                        ) : (
                          <StatusPill variant="attente">Brouillon</StatusPill>
                        )}
                      </td>
                      <td>
                        <details>
                          <summary>
                            {lignes.length} ligne{lignes.length > 1 ? "s" : ""} — Débit{" "}
                            {formaterEuros(totalDebit)} / Crédit {formaterEuros(totalCredit)}
                          </summary>
                          <div style={{ overflowX: "auto" }}>
                            <table>
                              <thead>
                                <tr>
                                  <th>Ordre</th>
                                  <th>Compte</th>
                                  <th>Sens</th>
                                  <th>Montant</th>
                                </tr>
                              </thead>
                              <tbody>
                                {lignes.map((ligne) => {
                                  const compte = comptesParId.get(ligne.compteId);
                                  const libelleCompte = compte
                                    ? `${compte.numero} — ${compte.nom}`
                                    : ligne.compteId;
                                  return (
                                    <tr key={ligne.id}>
                                      <td>{ligne.ordre}</td>
                                      <td>{libelleCompte}</td>
                                      <td>{ligne.sens === "DEBIT" ? "Débit" : "Crédit"}</td>
                                      <td data-openreplay-obscured>{formaterEuros(ligne.montant)}</td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </details>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}

        {!erreurChargement && total > LIMITE_PAR_PAGE ? (
          <nav aria-label="Pagination des écritures" style={{ marginTop: "0.75rem" }}>
            {aPrecedent ? (
              <Link
                className="btn-ghost btn-sm cut-xs"
                href={construireHrefComptabilite({
                  dateDebut,
                  dateFin,
                  journal,
                  origineType,
                  validee: valideeParam,
                  offset: offsetPrecedent,
                })}
              >
                Page précédente
              </Link>
            ) : (
              <span className="btn-ghost btn-sm cut-xs" aria-disabled="true">Page précédente</span>
            )}
            {" · "}
            <span>
              Page {pageCourante} / {totalPages}
            </span>
            {" · "}
            {aSuivant ? (
              <Link
                className="btn-ghost btn-sm cut-xs"
                href={construireHrefComptabilite({
                  dateDebut,
                  dateFin,
                  journal,
                  origineType,
                  validee: valideeParam,
                  offset: offsetSuivant,
                })}
              >
                Page suivante
              </Link>
            ) : (
              <span className="btn-ghost btn-sm cut-xs" aria-disabled="true">Page suivante</span>
            )}
          </nav>
        ) : null}
      </Panel>
    </main>
  );
}
