import { type NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// --- Stubs d'environnement : aucun secret ni connexion Postgres requis -------
vi.stubEnv(
  "DATABASE_URL",
  "postgres://midaserp:changeme@localhost:5432/midaserp",
);
vi.stubEnv("SESSION_SECRET", "cle-de-test-pour-les-unitaires");

// --- Mocks : base fictive, HMAC de session, Stripe et journal d'audit -------
// Le RBAC reste RÉEL (MATRICE de src/lib/autorisation.ts) : seul le
// verifierJetonSession HMAC de src/lib/auth.ts est remplace, afin que les
// tests 401/403 exercent vraiment la matrice deny-by-default. Le journal
// d'audit est mocke (collaborateur) mais on asserte qu'il recoit LE MEME
// tx que db.transaction : c'est exactement l'invariant "UPDATE + audit
// dans la meme transaction" que T-045 doit garantir.
const mocks = vi.hoisted(() => ({
  verifierJetonSession: vi.fn(),
  select: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  transaction: vi.fn(),
  consignerAudit: vi.fn(),
  stripeConfigure: vi.fn(),
  obtenirStripe: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  verifierJetonSession: mocks.verifierJetonSession,
}));
vi.mock("@/db", () => ({
  db: {
    select: mocks.select,
    insert: mocks.insert,
    update: mocks.update,
    transaction: mocks.transaction,
  },
}));
vi.mock("@/lib/stripe", () => ({
  stripeConfigure: mocks.stripeConfigure,
  obtenirStripe: mocks.obtenirStripe,
}));
vi.mock("@/lib/audit", () => ({
  consignerAudit: mocks.consignerAudit,
}));

import { commandesModules, abonnementsModules } from "@/db/schema";
import { POST } from "./route";

// --- Helpers -----------------------------------------------------------------
const COMMANDE_ID = "22222222-2222-4222-8222-222222222222";
const SESSION_STRIPE_ID = "cs_test_123";
const ABONNEMENT_STRIPE_ID = "sub_123";
const PAYEMENT_INTENT_ID = "pi_123";

// Objet chaineable (from / where / limit / set / returning) resolvant aux
// donnees passees en argument, sans ouvrir une connexion Postgres.
// L'objet est une Promise puis enrichie des methodes de chenage Drizzle,
// ce qui le rend awaitable sans propriete `then` litterale.
type MethodesChaine<T> = {
  from: () => Chaine<T>;
  where: () => Chaine<T>;
  limit: () => Chaine<T>;
  set: () => Chaine<T>;
  returning: () => Chaine<T>;
};
type Chaine<T> = Promise<T> & MethodesChaine<T>;

function construireChaine<T>(donnees: T): Chaine<T> {
  const chaine = Promise.resolve(donnees) as Chaine<T>;
  chaine.from = vi.fn(() => chaine);
  chaine.where = vi.fn(() => chaine);
  chaine.limit = vi.fn(() => chaine);
  chaine.set = vi.fn(() => chaine);
  chaine.returning = vi.fn(() => chaine);
  return chaine;
}

// Requete de test : session optionnelle, corps optionnel (jamais lu par
// la route — les assertions sur json/text le prouvent) et les proprietes
// d'un vrai NextRequest (headers, nextUrl) pour rester realiste.
function creerRequest(options: { session?: boolean; corps?: string } = {}) {
  const avecSession = options.session ?? true;
  return {
    cookies: {
      get: () => (avecSession ? { value: "jeton-de-session-valide" } : undefined),
    },
    json: vi.fn(async () => JSON.parse(options.corps ?? "{}")),
    text: vi.fn(async () => options.corps ?? ""),
    headers: { get: vi.fn(() => null) },
    nextUrl: { pathname: "/api/store/commandes/rembourser" },
  } as unknown as NextRequest;
}

function creerParams(id: string) {
  return { params: Promise.resolve({ id }) };
}

// Session valide retournee par le verifierJetonSession stubbe (le role est
// ensuite arbitré par la MATRICE reelle).
function definirSession(role: string) {
  mocks.verifierJetonSession.mockReturnValue({
    userId: "99999999-9999-9999-9999-999999999999",
    role,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 3600,
  });
}

type LigneCommande = {
  id: string;
  statut: string;
  montantTotalCentimes: number;
  stripeSessionId: string | null;
  stripeSubscriptionId: string | null;
};

// Ligne telle que le SELECT de la route la projette.
function commande(overrides: Partial<LigneCommande> = {}): LigneCommande {
  return {
    id: COMMANDE_ID,
    statut: "payee",
    montantTotalCentimes: 2500,
    stripeSessionId: SESSION_STRIPE_ID,
    stripeSubscriptionId: null,
    ...overrides,
  };
}

// Ligne telle que le RETURNING de l'UPDATE la projette.
function miseAJourRemboursee(overrides: Partial<LigneCommande> = {}) {
  return {
    id: COMMANDE_ID,
    statut: "remboursee",
    montantTotalCentimes: 2500,
    ...overrides,
  };
}

// Stripe factice : uniquement les methodes appelees par la route.
function creerStripe() {
  return {
    checkout: { sessions: { retrieve: vi.fn() } },
    invoicePayments: { list: vi.fn() },
    subscriptions: { retrieve: vi.fn(), cancel: vi.fn() },
    refunds: { create: vi.fn() },
  };
}

// tx expose par le mock de db.transaction : permet d'asserter que
// l'audit recoit exactement le meme objet de transaction que l'UPDATE.
type TxEspion = {
  select: typeof mocks.select;
  insert: typeof mocks.insert;
  update: typeof mocks.update;
};
let txEspion: TxEspion;

// Charge utile transmise a consignerAudit (3e argument).
function auditAppele() {
  expect(mocks.consignerAudit).toHaveBeenCalledTimes(1);
  return mocks.consignerAudit.mock.calls[0][2] as Record<string, unknown>;
}

// --- Tests -------------------------------------------------------------------
describe("POST /api/store/commandes/[id]/rembourser", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv(
      "DATABASE_URL",
      "postgres://midaserp:changeme@localhost:5432/midaserp",
    );
    vi.stubEnv("SESSION_SECRET", "cle-de-test-pour-les-unitaires");
    // La transaction rejoue la fonction sur un tx partageant les memes
    // mocks : update/insert de la route s'inscrivent sur mocks.update et
    // mocks.insert, comme dans la route reelle.
    txEspion = { select: mocks.select, insert: mocks.insert, update: mocks.update };
    mocks.transaction.mockImplementation(
      async (fonction: (tx: TxEspion) => Promise<unknown>) =>
        fonction(txEspion),
    );
    // Par defaut, Stripe est configure (les tests dedies le desactivent).
    mocks.stripeConfigure.mockReturnValue(true);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  // --- RBAC (MATRICE reelle) -------------------------------------------------
  it("retourne 401 sans session", async () => {
    const reponse = await POST(creerRequest({ session: false }), {
      params: Promise.resolve({ id: COMMANDE_ID }),
    });

    expect(reponse.status).toBe(401);
    expect(await reponse.json()).toEqual({ error: "Non authentifié" });
    expect(mocks.select).not.toHaveBeenCalled();
  });

  it("retourne 401 si le jeton est present mais refuse (HMAC invalide)", async () => {
    mocks.verifierJetonSession.mockReturnValue(null);

    const reponse = await POST(creerRequest(), creerParams(COMMANDE_ID));

    expect(reponse.status).toBe(401);
    expect(await reponse.json()).toEqual({ error: "Non authentifié" });
    expect(mocks.select).not.toHaveBeenCalled();
  });

  it("retourne 403 pour un rôle sans droit commandes:ecriture", async () => {
    // Role "artiste" : aucun droit table-wide sur "commandes" dans la
    // MATRICE (deny-by-default) → refus sans aucun accès à la route.
    definirSession("artiste");

    const reponse = await POST(creerRequest(), creerParams(COMMANDE_ID));

    expect(reponse.status).toBe(403);
    expect(await reponse.json()).toEqual({ error: "Non autorisé" });
    expect(mocks.select).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("retourne 403 pour pilotage (lecture seule, pas d'écriture)", async () => {
    definirSession("pilotage");

    const reponse = await POST(creerRequest(), creerParams(COMMANDE_ID));

    expect(reponse.status).toBe(403);
    expect(mocks.select).not.toHaveBeenCalled();
  });

  // --- Validation de l'id ----------------------------------------------------
  it("retourne 404 sur un id non-UUID sans interroger la base", async () => {
    // Un id malforme ferait planter le cast uuid de la clause WHERE (500) :
    // la route repond 404 "introuvable", meme message que la ligne absente,
    // pour ne pas creer d'oracle sur le format des ids.
    definirSession("gestionnaire");

    const reponse = await POST(creerRequest(), creerParams("pas-un-uuid"));

    expect(reponse.status).toBe(404);
    expect(await reponse.json()).toEqual({ error: "Commande introuvable" });
    expect(mocks.select).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("retourne 404 si la commande est introuvable (0 ligne)", async () => {
    definirSession("gestionnaire");
    mocks.select.mockReturnValue(construireChaine([]));

    const reponse = await POST(creerRequest(), creerParams(COMMANDE_ID));

    expect(reponse.status).toBe(404);
    expect(await reponse.json()).toEqual({ error: "Commande introuvable" });
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  // --- Garde d'appartenance supprimee (T-045) --------------------------------
  it("rembourse sans controle d'appartenance : le SELECT ne projette plus clientId", async () => {
    // Arbitrage T-045 : modele staff-only, aucun controle ligne a ligne.
    // L'ancien comparatif `commande.clientId !== session.userId` comparait
    // clients.id a utilisateurs.id (deux cles de nature differente) et
    // rejetait TOUT le monde en 403 : route morte. Le SELECT ne projetant
    // plus clientId, la route ne peut meme plus faire cette comparaison.
    definirSession("gestionnaire");
    mocks.select.mockReturnValue(construireChaine([commande()]));
    mocks.update.mockReturnValue(construireChaine([miseAJourRemboursee()]));
    const stripe = creerStripe();
    stripe.checkout.sessions.retrieve.mockResolvedValue({
      payment_intent: PAYEMENT_INTENT_ID,
    });
    stripe.refunds.create.mockResolvedValue({ id: "re_123" });
    mocks.obtenirStripe.mockReturnValue(stripe);

    const reponse = await POST(creerRequest(), creerParams(COMMANDE_ID));

    expect(reponse.status).toBe(200);
    const projection = mocks.select.mock.calls[0][0] as Record<string, unknown>;
    expect(projection).not.toHaveProperty("clientId");
    expect(projection).toEqual(
      expect.objectContaining({
        id: commandesModules.id,
        statut: commandesModules.statut,
        stripeSessionId: commandesModules.stripeSessionId,
        stripeSubscriptionId: commandesModules.stripeSubscriptionId,
      }),
    );
  });

  // --- Gardes de statut ------------------------------------------------------
  it("retourne 409 si la commande est déjà remboursée (idempotence métier)", async () => {
    definirSession("gestionnaire");
    const stripe = creerStripe();
    mocks.obtenirStripe.mockReturnValue(stripe);
    mocks.select.mockReturnValue(
      construireChaine([commande({ statut: "remboursee" })]),
    );

    const reponse = await POST(creerRequest(), creerParams(COMMANDE_ID));

    expect(reponse.status).toBe(409);
    expect(await reponse.json()).toEqual({
      error: "Cette commande a déjà été remboursée",
    });
    // Jamais d'appel Stripe ni de seconde transition sur un rejeu.
    expect(stripe.refunds.create).not.toHaveBeenCalled();
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.consignerAudit).not.toHaveBeenCalled();
  });

  it("retourne 409 si la commande n'est pas payée", async () => {
    definirSession("gestionnaire");
    mocks.select.mockReturnValue(
      construireChaine([commande({ statut: "en_attente" })]),
    );

    const reponse = await POST(creerRequest(), creerParams(COMMANDE_ID));

    expect(reponse.status).toBe(409);
    expect(await reponse.json()).toEqual({
      error: "La commande n'est pas payée, impossible de la rembourser",
    });
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("retourne 409 si le statut payee n'a aucune trace de paiement Stripe", async () => {
    definirSession("gestionnaire");
    const stripe = creerStripe();
    mocks.obtenirStripe.mockReturnValue(stripe);
    mocks.select.mockReturnValue(
      construireChaine([
        commande({ stripeSessionId: null, stripeSubscriptionId: null }),
      ]),
    );

    const reponse = await POST(creerRequest(), creerParams(COMMANDE_ID));

    expect(reponse.status).toBe(409);
    expect((await reponse.json()).error).toMatch(/Aucun paiement Stripe/);
    // Refus plutot que remboursement « cosmétique » : on ne marque pas
    // "remboursee" ce qu'on n'a pas pu rembourser.
    expect(stripe.refunds.create).not.toHaveBeenCalled();
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  // --- Degradation propre sans Stripe ----------------------------------------
  it("retourne 503 (pas 500) si STRIPE_SECRET_KEY est absente avec un abonnement lié", async () => {
    definirSession("administrateur");
    mocks.stripeConfigure.mockReturnValue(false);
    mocks.select.mockReturnValue(
      construireChaine([
        commande({ stripeSubscriptionId: ABONNEMENT_STRIPE_ID }),
      ]),
    );

    const reponse = await POST(creerRequest(), creerParams(COMMANDE_ID));

    expect(reponse.status).toBe(503);
    const corps = await reponse.json();
    expect(corps.error).toMatch(/STRIPE_SECRET_KEY/);
    // Ni client Stripe cree, ni ecriture : un abonnement non resilie ne
    // doit surtout pas etre marque "remboursee".
    expect(mocks.obtenirStripe).not.toHaveBeenCalled();
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.consignerAudit).not.toHaveBeenCalled();
  });

  it("bascule en remboursée avec une note si Stripe absent (paiement unique)", async () => {
    definirSession("gestionnaire");
    mocks.stripeConfigure.mockReturnValue(false);
    mocks.select.mockReturnValue(construireChaine([commande()]));
    mocks.update.mockReturnValue(construireChaine([miseAJourRemboursee()]));

    const reponse = await POST(creerRequest(), creerParams(COMMANDE_ID));

    expect(reponse.status).toBe(200);
    const corps = await reponse.json();
    expect(corps.statut).toBe("remboursee");
    expect(corps.remboursementId).toBeNull();
    expect(corps.note).toMatch(/remboursement manuel/i);
    // Aucun appel Stripe : le refund reel reste a emettre a la main.
    expect(mocks.obtenirStripe).not.toHaveBeenCalled();
    expect(mocks.update).toHaveBeenCalledTimes(1);
    // La note part aussi dans le journal d'audit (champ `apres` JSONB),
    // pour ne pas se perdre quand la reponse n'est plus sous les yeux
    // de personne.
    expect(auditAppele()).toEqual(
      expect.objectContaining({
        action: "modification",
        table: "commandes_modules",
        entiteId: COMMANDE_ID,
        apres: expect.objectContaining({
          statut: "remboursee",
          note: expect.stringMatching(/remboursement manuel/i),
        }),
      }),
    );
  });

  // --- Chemin succès : paiement unique ---------------------------------------
  it("rembourse réellement via Stripe avec une clé d'idempotence par commande", async () => {
    definirSession("gestionnaire");
    const stripe = creerStripe();
    stripe.checkout.sessions.retrieve.mockResolvedValue({
      payment_intent: PAYEMENT_INTENT_ID,
    });
    stripe.refunds.create.mockResolvedValue({ id: "re_123" });
    mocks.obtenirStripe.mockReturnValue(stripe);
    mocks.select.mockReturnValue(construireChaine([commande()]));
    const chaineCommande = construireChaine([miseAJourRemboursee()]);
    mocks.update.mockReturnValue(chaineCommande);

    const reponse = await POST(creerRequest(), creerParams(COMMANDE_ID));

    expect(reponse.status).toBe(200);
    expect(await reponse.json()).toEqual({
      id: COMMANDE_ID,
      statut: "remboursee",
      montantTotalCentimes: 2500,
      remboursementId: "re_123",
      abonnementResilie: false,
    });
    // Paiement resolu via la session Checkout d'origine, puis refund.
    expect(stripe.checkout.sessions.retrieve).toHaveBeenCalledWith(
      SESSION_STRIPE_ID,
    );
    expect(stripe.refunds.create).toHaveBeenCalledWith(
      { payment_intent: PAYEMENT_INTENT_ID },
      { idempotencyKey: `remboursement-commande-${COMMANDE_ID}` },
    );
    expect(chaineCommande.set).toHaveBeenCalledWith({ statut: "remboursee" });
    expect(chaineCommande.where).toHaveBeenCalled();
    // Pas d'abonnement sur cette commande : aucune desactivation locale.
    expect(mocks.update).toHaveBeenCalledTimes(1);
    expect(mocks.update.mock.calls[0][0]).toBe(commandesModules);
    // UPDATE + audit dans LA MEME transaction (invariant T-045).
    expect(mocks.transaction).toHaveBeenCalledTimes(1);
    expect(mocks.consignerAudit.mock.calls[0][0]).toBe(txEspion);
    expect(auditAppele()).toEqual(
      expect.objectContaining({
        action: "modification",
        table: "commandes_modules",
        entiteId: COMMANDE_ID,
        avant: expect.objectContaining({ statut: "payee" }),
        apres: expect.objectContaining({
          statut: "remboursee",
          remboursementId: "re_123",
          abonnementResilie: false,
        }),
      }),
    );
  });

  // --- Chemin succès : abonnement récurrent ----------------------------------
  it("résilie l'abonnement Stripe et désactive les abonnements locaux", async () => {
    definirSession("administrateur");
    const stripe = creerStripe();
    stripe.subscriptions.retrieve.mockResolvedValue({
      status: "active",
      latest_invoice: "in_123",
    });
    stripe.invoicePayments.list.mockResolvedValue({
      data: [
        {
          payment: { type: "payment_intent", payment_intent: PAYEMENT_INTENT_ID },
        },
      ],
    });
    stripe.refunds.create.mockResolvedValue({ id: "re_456" });
    stripe.subscriptions.cancel.mockResolvedValue({});
    mocks.obtenirStripe.mockReturnValue(stripe);
    mocks.select.mockReturnValue(
      construireChaine([
        commande({ stripeSubscriptionId: ABONNEMENT_STRIPE_ID }),
      ]),
    );
    const chaineCommande = construireChaine([miseAJourRemboursee()]);
    const chaineAbonnements = construireChaine([]);
    mocks.update
      .mockReturnValueOnce(chaineCommande)
      .mockReturnValueOnce(chaineAbonnements);

    const reponse = await POST(creerRequest(), creerParams(COMMANDE_ID));

    expect(reponse.status).toBe(200);
    expect(await reponse.json()).toEqual({
      id: COMMANDE_ID,
      statut: "remboursee",
      montantTotalCentimes: 2500,
      remboursementId: "re_456",
      abonnementResilie: true,
    });
    // Paiement resolu via les paiements de la derniere facture (D5).
    expect(stripe.invoicePayments.list).toHaveBeenCalledWith({
      invoice: "in_123",
      limit: 1,
    });
    expect(stripe.refunds.create).toHaveBeenCalledWith(
      { payment_intent: PAYEMENT_INTENT_ID },
      { idempotencyKey: `remboursement-commande-${COMMANDE_ID}` },
    );
    // Abonnement Stripe recorrent resilié.
    expect(stripe.subscriptions.cancel).toHaveBeenCalledWith(
      ABONNEMENT_STRIPE_ID,
    );
    // abonnements_modules desactive (actif=false) : sans cela, un client
    // remboursé garderait son accès payant.
    expect(chaineAbonnements.set).toHaveBeenCalledWith({
      actif: false,
      dateFin: expect.any(Date),
    });
    expect(chaineAbonnements.where).toHaveBeenCalled();
    expect(mocks.update).toHaveBeenCalledTimes(2);
    expect(mocks.update.mock.calls[0][0]).toBe(commandesModules);
    expect(mocks.update.mock.calls[1][0]).toBe(abonnementsModules);
    // UPDATE (x2) + audit dans LA MEME transaction.
    expect(mocks.consignerAudit.mock.calls[0][0]).toBe(txEspion);
    expect(auditAppele()).toEqual(
      expect.objectContaining({
        table: "commandes_modules",
        apres: expect.objectContaining({
          statut: "remboursee",
          remboursementId: "re_456",
          abonnementResilie: true,
        }),
      }),
    );
  });

  // --- Echecs Stripe : aucune ecriture en base -------------------------------
  it("retourne 502 sans changer le statut si l'appel refunds.create échoue", async () => {
    definirSession("gestionnaire");
    const stripe = creerStripe();
    stripe.checkout.sessions.retrieve.mockResolvedValue({
      payment_intent: PAYEMENT_INTENT_ID,
    });
    stripe.refunds.create.mockRejectedValue(new Error("card_declined"));
    mocks.obtenirStripe.mockReturnValue(stripe);
    mocks.select.mockReturnValue(construireChaine([commande()]));

    const reponse = await POST(creerRequest(), creerParams(COMMANDE_ID));

    expect(reponse.status).toBe(502);
    const corps = await reponse.json();
    expect(corps.error).toMatch(/Échec du remboursement Stripe/);
    expect(corps.error).toMatch(/card_declined/);
    // La commande reste "payee" : le rejeu est possible (cle
    // d'idempotence sur le remboursement, jamais de double remboursement).
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.consignerAudit).not.toHaveBeenCalled();
  });

  it("retourne 502 si la résiliation de l'abonnement échoue après le remboursement", async () => {
    definirSession("gestionnaire");
    const stripe = creerStripe();
    stripe.subscriptions.retrieve.mockResolvedValue({
      status: "active",
      latest_invoice: "in_123",
    });
    stripe.invoicePayments.list.mockResolvedValue({
      data: [
        {
          payment: { type: "payment_intent", payment_intent: PAYEMENT_INTENT_ID },
        },
      ],
    });
    stripe.refunds.create.mockResolvedValue({ id: "re_999" });
    stripe.subscriptions.cancel.mockRejectedValue(new Error("api_error"));
    mocks.obtenirStripe.mockReturnValue(stripe);
    mocks.select.mockReturnValue(
      construireChaine([
        commande({ stripeSubscriptionId: ABONNEMENT_STRIPE_ID }),
      ]),
    );

    const reponse = await POST(creerRequest(), creerParams(COMMANDE_ID));

    expect(reponse.status).toBe(502);
    const corps = await reponse.json();
    expect(corps.error).toMatch(/résiliation de l'abonnement Stripe échouée/);
    expect(corps.remboursementId).toBe("re_999");
    // Statut non consigné : le rejeu (sur, idempotent) refera la
    // résiliation sans rembourser deux fois.
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.consignerAudit).not.toHaveBeenCalled();
  });

  // --- Course concurrente : la garde de statut est dans le WHERE ------------
  it("retourne 409 si une requête concurrente a déjà remboursé la commande", async () => {
    definirSession("gestionnaire");
    const stripe = creerStripe();
    stripe.checkout.sessions.retrieve.mockResolvedValue({
      payment_intent: PAYEMENT_INTENT_ID,
    });
    // Meme resultat de refund (cle d'idempotence partagée)…
    stripe.refunds.create.mockResolvedValue({ id: "re_789" });
    mocks.obtenirStripe.mockReturnValue(stripe);
    mocks.select.mockReturnValue(construireChaine([commande()]));
    // …mais l'UPDATE atomique ne retient aucune ligne (garde
    // eq(statut,"payee") sur le WHERE : la course est deja gagnee).
    mocks.update.mockReturnValue(construireChaine([]));

    const reponse = await POST(creerRequest(), creerParams(COMMANDE_ID));

    expect(reponse.status).toBe(409);
    expect(await reponse.json()).toEqual({
      error: "Cette commande a déjà été remboursée",
    });
    expect(stripe.refunds.create).toHaveBeenCalledTimes(1);
    // 0 ligne ecrite → pas de desactivation d'abonnement, pas d'audit.
    expect(mocks.update).toHaveBeenCalledTimes(1);
    expect(mocks.consignerAudit).not.toHaveBeenCalled();
  });

  // --- Corps de requete ------------------------------------------------------
  it("ignore un corps JSON malformé (la route ne lit jamais le corps)", async () => {
    // La route n'a aucune entree metier hormis l'id de l'URL :
    // request.json()/request.text() ne sont jamais appeles, un corps
    // malforme ne peut donc pas faillir le traitement.
    definirSession("gestionnaire");
    const requete = creerRequest({ corps: "{pas-json" });
    mocks.select.mockReturnValue(construireChaine([commande()]));
    mocks.update.mockReturnValue(construireChaine([miseAJourRemboursee()]));
    const stripe = creerStripe();
    stripe.checkout.sessions.retrieve.mockResolvedValue({
      payment_intent: PAYEMENT_INTENT_ID,
    });
    stripe.refunds.create.mockResolvedValue({ id: "re_123" });
    mocks.obtenirStripe.mockReturnValue(stripe);

    const reponse = await POST(requete, creerParams(COMMANDE_ID));

    expect(reponse.status).toBe(200);
    expect(requete.json).not.toHaveBeenCalled();
    expect(requete.text).not.toHaveBeenCalled();
    expect(mocks.update).toHaveBeenCalledTimes(1);
  });
});
