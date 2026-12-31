import { sql } from "drizzle-orm";
import { db } from "@/db";
import { abonnements, clients, comptesBrevo, paliersTarifs } from "@/db/schema";

// Décision partagée avec /api/brevo/reserver-envoi.
// - `non_configure` : aucune limite exploitable pour ce palier (donnée
//   commerciale absente ou invalide) → refus permanent ;
// - `erreur` (T-032) : état illisible ou échec de lecture/écriture → refus
//   transitoire, distingué de `non_configure` pour que l'appelant sache qu'il
//   pourra réessayer plus tard (aucun envoi dans les deux cas).
export type DecisionQuota =
  | { autorise: true }
  | {
      autorise: false;
      raison: "compte" | "client" | "non_configure" | "erreur";
    };

// Dégradation silencieuse (D13, conventions AGENTS.md) : cette lib ne lit
// AUCUNE variable d'environnement — aucun `process.env`, donc aucune erreur
// bloquante possible quand `BREVO_QUOTA_CLE_INTERNE` (secret central-only)
// est absente. Comportement par défaut sûr, à conserver : c'est la route
// `/api/brevo/reserver-envoi` qui refuse en amont (503 « Configuration
// serveur incomplète », jamais 500) avant d'appeler cette fonction — donc
// aucune réservation émise et aucun envoi sans quota réservé. Ne jamais
// ajouter ici de lecture d'env : elle ne ferait qu'introduire un nouveau
// point de crash sur un secret optionnel.

type EtatCompte = { nombreEnvoye: number; plafond: number };
type EtatClient = { nombreEnvoye: number; plafond: number | null };

// UUID v4 strict : 8-4-4-4-12 hex, version 4 (1er chiffre du 3e bloc = 4)
// et variante RFC 4122 (8/9/a/b). Les deux cas sont acceptés (Postgres
// normalise les colonnes `uuid`), mais tout autre format est rejeté ici,
// avant toute requête.
const UUID_V4_STRICT =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Défense en profondeur (T-036, audit P1 #5) : valide l'identifiant de
 * client avant toute requête. La route `/api/brevo/reserver-envoi`
 * valide déjà son corps avec zod, mais un futur appelant pourrait passer
 * une entrée non validée — mieux vaut refuser côté lib que d'atteindre
 * les compteurs.
 *
 * `unknown` volontaire : au niveau JavaScript une valeur non-string peut
 * toujours arriver (appelant non typé) ; on échoue alors fermé
 * (fail-closed, repli documenté D13) plutôt que de laisser la coercion
 * implicite de `RegExp.test` décider du sort de la requête. Ne change
 * rien pour une entrée valide.
 */
export function estClientIdValide(clientId: unknown): boolean {
  if (typeof clientId !== "string") {
    return false;
  }
  return UUID_V4_STRICT.test(clientId);
}

// Plafond exploitable : uniquement un entier strictement positif. NaN,
// ±Infinity, valeur non entière ou négative ne bornent RIEN (toute
// comparaison avec ces valeurs est fausse → laisserait passer un envoi
// illimité) : c'est exactement le « quota non borné » de l'audit, traité
// comme une configuration absente et donc refusé.
function estPlafondValide(plafond: number): boolean {
  return Number.isInteger(plafond) && plafond > 0;
}

// Compteur lu en base : uniquement un entier ≥ 0. Tout autre état
// (valeur illisible, négative, non entière) est un état inconnu.
function estCompteurValide(nombre: number): boolean {
  return Number.isInteger(nombre) && nombre >= 0;
}

// Conversion tolérante mais fail-closed d'une valeur lue depuis la base :
// un nombre ou une chaîne numérique entière est accepté (le pilote peut
// varier), tout le reste — `null`, `undefined`, `NaN`, objet, chaîne vide
// — renvoie `null` et se traduit par un refus. Surtout, une ligne absente
// ne devient JAMAIS un « 0 » supposé : c'était le fail-open qui laissait
// envoyer au-delà du plafond quand la lecture échouait.
function compteurLis(valeur: unknown): number | null {
  if (typeof valeur === "number") {
    return estCompteurValide(valeur) ? valeur : null;
  }
  if (typeof valeur === "string" && valeur.trim() !== "") {
    const nombre = Number(valeur);
    return estCompteurValide(nombre) ? nombre : null;
  }
  return null;
}

// Logique pure, sans accès base : facile à tester, et c'est la seule
// source de vérité sur "qui a le droit d'envoyer" une fois les compteurs
// lus. plafond client à null = pas encore configuré pour ce palier
// (donnée commerciale non encore décidée) : refusé par défaut plutôt que
// traité comme illimité.
//
// Fail-closed (T-032) : plafond qui ne borne pas (null, NaN, ≤ 0) →
// `non_configure` ; compteur illisible (état inconnu) → `erreur` ; dans
// les deux cas un refus, jamais une autorisation par défaut.
export function evaluerQuota(
  compte: EtatCompte,
  client: EtatClient,
): DecisionQuota {
  if (client.plafond === null || !estPlafondValide(client.plafond)) {
    return { autorise: false, raison: "non_configure" };
  }
  if (!estPlafondValide(compte.plafond)) {
    return { autorise: false, raison: "non_configure" };
  }
  if (
    !estCompteurValide(client.nombreEnvoye) ||
    !estCompteurValide(compte.nombreEnvoye)
  ) {
    return { autorise: false, raison: "erreur" };
  }
  if (client.nombreEnvoye >= client.plafond) {
    return { autorise: false, raison: "client" };
  }
  if (compte.nombreEnvoye >= compte.plafond) {
    return { autorise: false, raison: "compte" };
  }
  return { autorise: true };
}

// Refus interne porté hors de la transaction : lever cette erreur annule
// les incrémentations déjà appliquées (rollback, aucun crédit volé ni
// perdu) puis est convertie en décision par `reserverEnvoiBrevo`.
class RefusQuota extends Error {
  readonly raison: "compte" | "client" | "erreur";

  constructor(raison: "compte" | "client" | "erreur") {
    super(`Réservation de quota refusée (${raison})`);
    this.raison = raison;
  }
}

/**
 * Réserve un envoi pour un client sur le compte Brevo mutualisé de son
 * palier actif, de façon atomique (verrouillage de ligne en transaction) :
 * deux clients qui envoient au même instant ne peuvent pas dépasser le
 * plafond du compte à eux deux. Incrémente les compteurs seulement si
 * l'envoi est autorisé.
 *
 * Fail-closed (T-032) : état illisible, plafond non borné ou échec de
 * base → refus (`erreur` / `non_configure`), jamais d'exception propagée
 * et surtout jamais `autorise: true` sans quota réservé. Une exception
 * laissée filer ferterait la route sur un 500 non JSON au lieu d'une
 * décision interprétable.
 */
export async function reserverEnvoiBrevo(
  clientId: string,
): Promise<DecisionQuota> {
  // Garde d'entrée : un clientId non conforme ne doit jamais atteindre la
  // base (ni les compteurs, ni un oracle d'existence). Refus silencieux,
  // même décision que « pas d'abonnement trouvé » : aucun throw, aucune
  // requête émise.
  if (!estClientIdValide(clientId)) {
    return { autorise: false, raison: "non_configure" } as const;
  }
  // Normalisation de la casse : les colonnes sont en type `uuid`, donc
  // sans effet sur le résultat, mais les requêtes restent déterministes.
  const id = clientId.toLowerCase();

  const jour = new Date().toISOString().slice(0, 10);

  try {
    return await db.transaction(async (tx): Promise<DecisionQuota> => {
      // 1. Essaye la jointure exacte : palier + typeStructure du client.
      let [configuration] = await tx
        .select({
          plafondClient: paliersTarifs.plafondEnvoisEmailParJour,
          compteBrevoId: paliersTarifs.compteBrevoId,
          plafondCompte: comptesBrevo.plafondEnvoisParJour,
        })
        .from(abonnements)
        .innerJoin(clients, sql`${clients.id} = ${abonnements.clientId}`)
        .innerJoin(
          paliersTarifs,
          sql`${paliersTarifs.palier} = ${abonnements.palier} AND ${paliersTarifs.typeStructure} = ${clients.typeStructure}`,
        )
        .leftJoin(
          comptesBrevo,
          sql`${comptesBrevo.id} = ${paliersTarifs.compteBrevoId}`,
        )
        .where(sql`${abonnements.clientId} = ${id}`)
        .limit(1);

      // 2. Cas dégradé : la combinaison (palier, typeStructure) n'existe pas dans
      // paliers_tarifs (ex. nouveau typeStructure ajouté avant que les tarifs
      // ne soient saisis). Repli DÉTERMINISTE sur "association" (palier de
      // référence historiquement le plus complet) + avertissement. JAMAIS de
      // sélection arbitraire (ancien bug : jointure sur palier seul = choix
      // aléatoire entre plusieurs typeStructure).
      if (!configuration) {
        console.warn(
          `[brevo-quota] Configuration introuvable pour client ${id} (palier + typeStructure). Repli déterministe sur typeStructure="association".`,
        );
        [configuration] = await tx
          .select({
            plafondClient: paliersTarifs.plafondEnvoisEmailParJour,
            compteBrevoId: paliersTarifs.compteBrevoId,
            plafondCompte: comptesBrevo.plafondEnvoisParJour,
          })
          .from(abonnements)
          .innerJoin(clients, sql`${clients.id} = ${abonnements.clientId}`)
          .innerJoin(
            paliersTarifs,
            sql`${paliersTarifs.palier} = ${abonnements.palier} AND ${paliersTarifs.typeStructure} = 'association'`,
          )
          .leftJoin(
            comptesBrevo,
            sql`${comptesBrevo.id} = ${paliersTarifs.compteBrevoId}`,
          )
          .where(sql`${abonnements.clientId} = ${id}`)
          .limit(1);
      }

      if (!configuration || !configuration.compteBrevoId) {
        // Pas d'abonnement trouvé, ou palier sans compte mutualisé (Custom,
        // BYOK) : ce mécanisme ne s'applique pas, l'appelant doit utiliser
        // sa propre clé API directement.
        return { autorise: false, raison: "non_configure" } as const;
      }
      const compteBrevoId = configuration.compteBrevoId;
      const plafondCompte = configuration.plafondCompte;
      const plafondClient = configuration.plafondClient;
      if (
        plafondCompte === null ||
        plafondClient === null ||
        !estPlafondValide(plafondCompte) ||
        !estPlafondValide(plafondClient)
      ) {
        // Plafond client non décidé (NULL) ou plafond qui ne borne pas
        // réellement (0, négatif, hors entier) : refus, jamais un envoi
        // sans limite (README : « refusé par défaut plutôt qu'illimité »).
        return { autorise: false, raison: "non_configure" } as const;
      }

      // Verrouille et lit l'usage du compte pour aujourd'hui (le crée à 0
      // s'il n'existe pas encore).
      await tx.execute(sql`
        INSERT INTO brevo_usage_compte (compte_brevo_id, jour, nombre_envoye)
        VALUES (${compteBrevoId}, ${jour}, 0)
        ON CONFLICT (compte_brevo_id, jour) DO NOTHING
      `);
      const compteLignes = await tx.execute<{ nombre_envoye: unknown }>(sql`
        SELECT nombre_envoye FROM brevo_usage_compte
        WHERE compte_brevo_id = ${compteBrevoId} AND jour = ${jour}
        FOR UPDATE
      `);

      await tx.execute(sql`
        INSERT INTO brevo_usage_client (client_id, jour, nombre_envoye)
        VALUES (${id}, ${jour}, 0)
        ON CONFLICT (client_id, jour) DO NOTHING
      `);
      const clientLignes = await tx.execute<{ nombre_envoye: unknown }>(sql`
        SELECT nombre_envoye FROM brevo_usage_client
        WHERE client_id = ${id} AND jour = ${jour}
        FOR UPDATE
      `);

      // État inconnu → refus (fail-closed) : une ligne absente ou une
      // valeur illisible n'est jamais assimilée à « 0 envoyé », ce qui
      // aurait autorisé un envoi au-delà du plafond.
      const nombreCompte = compteurLis(compteLignes[0]?.nombre_envoye);
      const nombreClient = compteurLis(clientLignes[0]?.nombre_envoye);
      if (nombreCompte === null || nombreClient === null) {
        throw new RefusQuota("erreur");
      }

      const decision = evaluerQuota(
        { nombreEnvoye: nombreCompte, plafond: plafondCompte },
        { nombreEnvoye: nombreClient, plafond: plafondClient },
      );

      if (!decision.autorise) {
        return decision;
      }

      // Incrémentation bornée EN SQL, en plus du verrou `FOR UPDATE` et de
      // la vérification ci-dessus : même si la lecture était faussée, le
      // compteur ne peut pas dépasser le plafond du palier. `RETURNING`
      // prouve l'écriture : 0 ligne = l'état a changé depuis la lecture
      // → rollback (throw) et refus, jamais d'autorisation sans crédit
      // réservé.
      const compteMisAJour = await tx.execute<{ nombre_envoye: number }>(sql`
        UPDATE brevo_usage_compte
        SET nombre_envoye = nombre_envoye + 1
        WHERE compte_brevo_id = ${compteBrevoId} AND jour = ${jour}
          AND nombre_envoye < ${plafondCompte}
        RETURNING nombre_envoye
      `);
      if (compteMisAJour.length === 0) {
        throw new RefusQuota("compte");
      }

      const clientMisAJour = await tx.execute<{ nombre_envoye: number }>(sql`
        UPDATE brevo_usage_client
        SET nombre_envoye = nombre_envoye + 1
        WHERE client_id = ${id} AND jour = ${jour}
          AND nombre_envoye < ${plafondClient}
        RETURNING nombre_envoye
      `);
      if (clientMisAJour.length === 0) {
        throw new RefusQuota("client");
      }

      return { autorise: true } as const;
    });
  } catch (erreur) {
    // Échec de lecture/écriture, état inconnu ou exception inattendue :
    // refus fail-closed (T-032). L'appelant reçoit une décision JSON
    // plutôt qu'une exception (donc pas de 500 hors format `{ error }`),
    // et surtout jamais `autorise: true` sans quota réservé — l'envoi ne
    // partira pas. Aucun détail technique n'est propagé (pas de fuite
    // d'erreur SQL dans la réponse).
    if (erreur instanceof RefusQuota) {
      return { autorise: false, raison: erreur.raison } as const;
    }
    return { autorise: false, raison: "erreur" } as const;
  }
}
