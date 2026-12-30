import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Faux tracker : enregistre les appels pour vérifier le comportement du module
// sans toucher au vrai paquet @openreplay/tracker.
vi.mock("@openreplay/tracker/cjs", () => {
  class FauxTracker {
    static instances: FauxTracker[] = [];
    options: Record<string, unknown>;
    demarrages: Array<Record<string, unknown> | undefined> = [];
    arrets = 0;
    annulations = 0;
    identifiants: string[] = [];
    metadonnees: Record<string, string> = {};
    evenements: Array<{ nom: string; donnees: Record<string, unknown> }> = [];

    constructor(options: Record<string, unknown>) {
      this.options = options;
      FauxTracker.instances.push(this);
    }

    start(opts?: Record<string, unknown>) {
      this.demarrages.push(opts);
      return Promise.resolve({ success: true });
    }

    stop() {
      this.arrets += 1;
      return undefined;
    }

    discard() {
      this.annulations += 1;
    }

    setUserID(id: string) {
      this.identifiants.push(id);
    }

    setMetadata(cle: string, valeur: string) {
      this.metadonnees[cle] = valeur;
    }

    event(nom: string, donnees: Record<string, unknown>) {
      this.evenements.push({ nom, donnees });
    }
  }
  return { default: FauxTracker };
});

import {
  assainirDonneesEvenement,
  CLE_CONSENTEMENT_SUIVI,
  estPageSensible,
  niveauMasquageElement,
  pseudonymiserIdentifiant,
} from "./openreplay";

type InstanceFauxTracker = {
  demarrages: Array<Record<string, unknown> | undefined>;
  arrets: number;
  annulations: number;
  identifiants: string[];
  metadonnees: Record<string, string>;
  evenements: Array<{ nom: string; donnees: Record<string, unknown> }>;
};

type ApiModule = typeof import("./openreplay") & {
  magasin: Map<string, string>;
  instances: InstanceFauxTracker[];
  placerChemin: (chemin: string) => void;
};

// Attendre que les micro/macrotâches en attente (import dynamique + start)
// se résolvent avant d'assertionner.
function attendre(ms = 15): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Réinitialise les modules (état du tracker, instances du faux) et simule un
// navigateur avec localStorage contrôlable + position de page (par défaut une
// page interne : /login et les autres pages sensibles sont exclues du suivi
// depuis T-048g, les tests qui l'étudient passent un chemin explicite).
async function charger(options?: {
  consentement?: boolean;
  chemin?: string;
}): Promise<ApiModule> {
  vi.resetModules();
  const magasin = new Map<string, string>();
  if (options?.consentement) magasin.set(CLE_CONSENTEMENT_SUIVI, "accorde");
  const fenetre = {
    location: {
      hostname: "client-a.midaserp.com",
      pathname: options?.chemin ?? "/",
    },
    localStorage: {
      getItem: (cle: string) => magasin.get(cle) ?? null,
      setItem: (cle: string, valeur: string) => {
        magasin.set(cle, valeur);
      },
      removeItem: (cle: string) => {
        magasin.delete(cle);
      },
    },
    // Histoire factice : la surveillance des navigations T-048g les patche
    // (pushState/replaceState) et réévalue l'exclusion à chaque appel.
    history: {
      pushState: () => undefined,
      replaceState: () => undefined,
    },
    addEventListener: () => undefined,
  };
  vi.stubGlobal("window", fenetre);
  const api = (await import("./openreplay")) as ApiModule;
  const fauxModule = (await import("@openreplay/tracker/cjs")) as unknown as {
    default: { instances: InstanceFauxTracker[] };
  };
  // Le faux tracker est partagé entre tests (le mock n'est pas réévalué) :
  // on repart d'une liste vide pour n'observer que les instances du test.
  fauxModule.default.instances.length = 0;
  // L'objet module est scellé : on copie les exports dans un objet modifiable.
  return {
    ...api,
    magasin,
    instances: fauxModule.default.instances,
    placerChemin: (chemin: string) => {
      fenetre.location.pathname = chemin;
    },
  };
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_OPENREPLAY_PROJECT_KEY", "cle-de-test");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("openreplay — consentement (P1-2)", () => {
  it("ne démarre jamais le tracker sans consentement et ne lève aucune erreur", async () => {
    const api = await charger({ consentement: false });

    expect(() => {
      api.demarrerSuiviAnonyme();
      api.demarrerSuiviUx({ userId: "user-1", role: "gestionnaire" });
      api.suivreEvenementMetier("connexion_echouee");
      api.suivreEvenementMetier("module_propose", { categorie: "a" });
    }).not.toThrow();

    await attendre();
    expect(api.instances).toHaveLength(0);
  });

  it("démarre après accorderConsentementSuivi et réapplique le souhait en attente", async () => {
    const api = await charger({ consentement: false });

    api.demarrerSuiviUx({ userId: "user-1", role: "gestionnaire" });
    await attendre();
    expect(api.instances).toHaveLength(0); // toujours pas de tracker

    api.accorderConsentementSuivi();
    await vi.waitFor(() => expect(api.instances).toHaveLength(1));

    const instance = api.instances[0];
    await vi.waitFor(() => expect(instance.identifiants).toHaveLength(1));
    expect(instance.identifiants[0]).toMatch(/^u-[0-9a-f]{8}$/);
    expect(instance.identifiants[0]).not.toContain("user-1");
    expect(instance.metadonnees.role).toBe("gestionnaire");
    expect(instance.metadonnees.tenant).toBe("client-a");
    expect(api.magasin.get(CLE_CONSENTEMENT_SUIVI)).toBe("accorde");
  });

  it("reste inert si la clé de projet est absente (dégradation silencieuse)", async () => {
    vi.stubEnv("NEXT_PUBLIC_OPENREPLAY_PROJECT_KEY", "");
    const api = await charger({ consentement: true });

    api.demarrerSuiviAnonyme();
    api.demarrerSuiviUx({ userId: "user-1", role: "mc" });
    await attendre();
    expect(api.instances).toHaveLength(0);
  });

  it("retirerConsentementSuivi appelle discard() et coupe les événements", async () => {
    const api = await charger({ consentement: true });
    api.demarrerSuiviAnonyme();
    await vi.waitFor(() => expect(api.instances).toHaveLength(1));
    const instance = api.instances[0];

    api.suivreEvenementMetier("module_propose", { categorie: "salon" });
    expect(instance.evenements).toHaveLength(1);

    api.retirerConsentementSuivi();
    expect(instance.annulations).toBe(1);
    expect(api.magasin.has(CLE_CONSENTEMENT_SUIVI)).toBe(false);

    expect(() => {
      api.suivreEvenementMetier("contact_exporte");
      api.demarrerSuiviAnonyme();
    }).not.toThrow();
    await attendre();
    expect(instance.evenements).toHaveLength(1); // plus rien envoyé
    expect(api.instances).toHaveLength(1); // pas de redémarrage
  });
});

describe("openreplay — PII (P1-1)", () => {
  it("pseudonymise de façon stable, distincte et non réversible", () => {
    const a1 = pseudonymiserIdentifiant("user-1");
    const a2 = pseudonymiserIdentifiant("user-1");
    const b = pseudonymiserIdentifiant("user-2");

    expect(a1).toBe(a2);
    expect(a1).not.toBe(b);
    expect(a1).toMatch(/^u-[0-9a-f]{8}$/);
    expect(a1).not.toContain("user-1");
    expect(pseudonymiserIdentifiant("jean@exemple.fr")).not.toContain("jean");
  });

  it("omet les clés PII et masque emails/téléphones dans les événements", () => {
    const propre = assainirDonneesEvenement({
      email: "jean.dupont@exemple.fr",
      nom: "Jean Dupont",
      telephone: "0612345678",
      userId: "uuid-brut",
      montant: 120,
      source: "salon",
      commentaire: "appeler au 0612345678 ou jean@exemple.fr",
      estNouveau: true,
    });

    expect(Object.keys(propre).sort()).toEqual([
      "commentaire",
      "estNouveau",
      "source",
    ]);
    expect(propre.source).toBe("salon");
    expect(propre.estNouveau).toBe(true);
    expect(propre.commentaire).toBe(
      "appeler au [numero masque] ou [email masquee]",
    );
    expect(JSON.stringify(propre)).not.toContain("jean");
    expect(JSON.stringify(propre)).not.toContain("0612345678");
    expect(JSON.stringify(propre)).not.toContain("uuid-brut");
  });

  it("ne transmet jamais de PII en clair via suivreEvenementMetier", async () => {
    const api = await charger({ consentement: true });
    api.demarrerSuiviAnonyme();
    await vi.waitFor(() => expect(api.instances).toHaveLength(1));

    api.suivreEvenementMetier("billet_vendu", {
      source: "salon",
      email: "client@exemple.fr",
      nom: "Client Exemple",
    });

    const instance = api.instances[0];
    expect(instance.evenements).toHaveLength(1);
    expect(instance.evenements[0].donnees).toEqual({ source: "salon" });
  });

  it("masque le DOM par défaut (privateMode) et respecte DoNotTrack", async () => {
    const api = await charger({ consentement: true });
    api.demarrerSuiviAnonyme();
    await vi.waitFor(() => expect(api.instances).toHaveLength(1));

    const options = (
      api.instances[0] as unknown as {
        options: Record<string, unknown>;
      }
    ).options;
    expect(options.privateMode).toBe(true);
    expect(options.obscureTextEmails).toBe(true);
    expect(options.obscureTextNumbers).toBe(true);
    expect(options.respectDoNotTrack).toBe(true);
    expect(options.obscureInputEmails).toBe(true);
    expect(options.obscureInputNumbers).toBe(true);
  });
});

describe("openreplay — réinitialisation d'identité (P1-3)", () => {
  it("purge la session au changement d'utilisateur et applique le nouvel identifiant", async () => {
    const api = await charger({ consentement: true, chemin: "/" });
    api.demarrerSuiviUx({ userId: "user-a", role: "mc" });
    await vi.waitFor(() =>
      expect(api.instances[0]?.identifiants).toHaveLength(1),
    );

    api.demarrerSuiviUx({ userId: "user-b", role: "artiste" });
    await vi.waitFor(() =>
      expect(api.instances[0]?.identifiants).toHaveLength(2),
    );

    const instance = api.instances[0];
    expect(instance.identifiants[1]).not.toBe(instance.identifiants[0]);
    expect(instance.arrets).toBe(1);
    expect(instance.demarrages).toContainEqual({ forceNew: true });
    expect(instance.metadonnees.role).toBe("artiste");
  });

  it("reinitialiserIdentite termine la session et en repart une neuve", async () => {
    const api = await charger({ consentement: true, chemin: "/" });
    api.demarrerSuiviUx({ userId: "user-a", role: "mc" });
    await vi.waitFor(() =>
      expect(api.instances[0]?.identifiants).toHaveLength(1),
    );

    expect(() => api.reinitialiserIdentite()).not.toThrow();
    const instance = api.instances[0];
    await vi.waitFor(() => expect(instance.arrets).toBe(1));
    await vi.waitFor(() =>
      expect(instance.demarrages).toContainEqual({ forceNew: true }),
    );
  });

  it("exclut /login : arrête le suivi, purge l'identité et ne redémarre pas", async () => {
    const api = await charger({ consentement: true, chemin: "/" });
    api.demarrerSuiviUx({ userId: "user-a", role: "mc" });
    await vi.waitFor(() =>
      expect(api.instances[0]?.identifiants).toHaveLength(1),
    );

    // Déconnexion : navigation vers /login (page sensible, T-048g).
    api.placerChemin("/login");
    api.demarrerSuiviAnonyme();
    await attendre();

    const instance = api.instances[0];
    expect(instance.arrets).toBe(1);
    // Aucun (re)démarrage sur la page sensible.
    expect(instance.demarrages).toHaveLength(1);
    // Aucun événement métier pendant l'exclusion (connexion_echouee compris).
    api.suivreEvenementMetier("connexion_echouee");
    expect(instance.evenements).toHaveLength(0);

    // Retour dans l'application : session neuve + identité réappliquée.
    api.placerChemin("/");
    api.demarrerSuiviUx({ userId: "user-a", role: "mc" });
    await vi.waitFor(() => expect(instance.identifiants).toHaveLength(2));
    expect(instance.identifiants[1]).toBe(instance.identifiants[0]);
    expect(instance.arrets).toBe(1);
    // Reprise sur une session NEUVE (jamais de reconstruction d'identité).
    expect(instance.demarrages).toContainEqual({ forceNew: true });
  });

  it("ne purge pas l'identité quand le suivi anonyme relance hors /login", async () => {
    const api = await charger({
      consentement: true,
      chemin: "/store/proposer",
    });
    api.demarrerSuiviUx({ userId: "user-a", role: "mc" });
    await vi.waitFor(() =>
      expect(api.instances[0]?.identifiants).toHaveLength(1),
    );

    api.demarrerSuiviAnonyme();
    await attendre();

    const instance = api.instances[0];
    expect(instance.arrets).toBe(0);
    expect(instance.identifiants).toHaveLength(1);
  });
});

// Élément DOM minimal pour tester niveauMasquageElement sans jsdom.
function fauxElement(desc: {
  balise?: string;
  type?: string;
  attributs?: Record<string, string>;
  texte?: string;
  enfants?: number;
}): Element {
  return {
    tagName: desc.balise ?? "DIV",
    type: desc.type,
    getAttribute: (nom: string) => desc.attributs?.[nom] ?? null,
    children: Array.from({ length: desc.enfants ?? 0 }),
    textContent: desc.texte ?? "",
    parentElement: null,
  } as unknown as Element;
}

describe("openreplay — pages sensibles (T-048g)", () => {
  it("estPageSensible reconnaît les six familles de pages publiques", () => {
    for (const chemin of [
      "/login",
      "/confidentialite",
      "/mentions-legales",
      "/repondre/abc",
      "/vitrine",
      "/vitrine/evenements",
      "/widget",
    ]) {
      expect(estPageSensible(chemin)).toBe(true);
    }
    for (const chemin of [
      "/",
      "/dashboard",
      "/contacts",
      "/loginx",
      "/vitrineaux",
      "/widgetfoo",
      "/repondre-autre",
      "/store/proposer",
    ]) {
      expect(estPageSensible(chemin)).toBe(false);
    }
  });

  it("normalise query string et hash avant de comparer", () => {
    expect(estPageSensible("/login?q=1#h")).toBe(true);
    expect(estPageSensible("/confidentialite#contact")).toBe(true);
    expect(estPageSensible("/repondre/abc?session=1")).toBe(true);
    expect(estPageSensible("/contacts?q=1#h")).toBe(false);
    expect(estPageSensible("/store/proposer?src=banniere")).toBe(false);
  });

  it("est fail-closed sans fenêtre et lit le chemin courant sinon", async () => {
    vi.unstubAllGlobals();
    expect(estPageSensible()).toBe(true); // SSR : on ne suit rien par défaut

    const charge = await charger({ consentement: true, chemin: "/vitrine" });
    expect(charge.estPageSensible()).toBe(true);
    charge.placerChemin("/contacts");
    expect(charge.estPageSensible()).toBe(false);
  });

  it("ne démarre jamais le suivi sur les six familles de pages sensibles", async () => {
    for (const chemin of [
      "/login",
      "/confidentialite",
      "/mentions-legales",
      "/repondre/abc",
      "/vitrine/evenements",
      "/widget",
    ]) {
      const api = await charger({ consentement: true, chemin });
      api.demarrerSuiviUx({ userId: "user-1", role: "mc" });
      api.demarrerSuiviAnonyme();
      await attendre();
      expect(api.instances).toHaveLength(0);
    }
  });

  it("applique l'exclusion lors d'une navigation interne (pushState)", async () => {
    const api = await charger({ consentement: true, chemin: "/" });
    api.demarrerSuiviUx({ userId: "user-a", role: "mc" });
    await vi.waitFor(() => expect(api.instances).toHaveLength(1));
    const instance = api.instances[0];

    // Navigation client (Next.js pushState) vers la page de confidentialité.
    api.placerChemin("/confidentialite");
    window.history.pushState({}, "", "/confidentialite");
    await attendre();

    expect(instance.arrets).toBe(1);
    // Aucun redémarrage sur la page sensible.
    expect(instance.demarrages).toHaveLength(1);
    api.suivreEvenementMetier("contact_exporte");
    expect(instance.evenements).toHaveLength(0);
  });

  it("reprend le suivi au retour sur une page non sensible", async () => {
    const api = await charger({ consentement: true, chemin: "/" });
    api.demarrerSuiviUx({ userId: "user-a", role: "mc" });
    await vi.waitFor(() =>
      expect(api.instances[0]?.identifiants).toHaveLength(1),
    );
    const instance = api.instances[0];

    api.placerChemin("/mentions-legales");
    window.history.replaceState({}, "", "/mentions-legales");
    await attendre();
    expect(instance.arrets).toBe(1);

    api.placerChemin("/");
    api.demarrerSuiviUx({ userId: "user-a", role: "mc" });
    await vi.waitFor(() => expect(instance.identifiants).toHaveLength(2));
    expect(instance.arrets).toBe(1);
    // Reprise sur une session NEUVE (forceNew) après le passage sensible.
    expect(instance.demarrages).toContainEqual({ forceNew: true });
    api.suivreEvenementMetier("evenement_cree");
    expect(instance.evenements).toHaveLength(1);
  });

  it("conserve le souhait anonyme exprimé sur /login et reprend au retour", async () => {
    const api = await charger({ consentement: true, chemin: "/login" });
    // Page sensible : le souhait est enregistré, rien ne démarre.
    api.demarrerSuiviAnonyme();
    await attendre();
    expect(api.instances).toHaveLength(0);

    // Navigation interne vers une page suivie : le souhait conservé redémarre.
    api.placerChemin("/");
    window.history.pushState({}, "", "/");
    await vi.waitFor(() => expect(api.instances).toHaveLength(1));

    const instance = api.instances[0];
    // Premier démarrage direct : rien n'avait été arrêté, donc aucune reprise
    // forceNew (session neuve) n'est nécessaire.
    expect(instance.arrets).toBe(0);
    expect(instance.demarrages).toHaveLength(1);
    expect(instance.demarrages).not.toContainEqual({ forceNew: true });
  });
});

describe("openreplay — domSanitizer (T-048g)", () => {
  it("branche un domSanitizer fonctionnel à côté de privateMode", async () => {
    const api = await charger({ consentement: true, chemin: "/" });
    api.demarrerSuiviAnonyme();
    await vi.waitFor(() => expect(api.instances).toHaveLength(1));

    const options = (
      api.instances[0] as unknown as { options: Record<string, unknown> }
    ).options;
    expect(options.privateMode).toBe(true);
    expect(typeof options.domSanitizer).toBe("function");
    // Le filet d'escalade branché est exactement la fonction exportée (même
    // référence), pas un wrapper improvisé.
    expect(options.domSanitizer).toBe(api.niveauMasquageElement);
    expect(options.respectDoNotTrack).toBe(true);
  });

  it("escalade le masquage des éléments sensibles (escalade uniquement)", () => {
    // Champs sensibles et saisie libre → Hidden (2), même zone démasquée.
    expect(
      niveauMasquageElement(fauxElement({ balise: "INPUT", type: "password" })),
    ).toBe(2);
    expect(
      niveauMasquageElement(fauxElement({ balise: "INPUT", type: "email" })),
    ).toBe(2);
    expect(
      niveauMasquageElement(fauxElement({ balise: "INPUT", type: "tel" })),
    ).toBe(2);
    expect(niveauMasquageElement(fauxElement({ balise: "TEXTAREA" }))).toBe(2);

    // Indices PII dans les attributs (href mailto:/tel:…) → Hidden (2).
    expect(
      niveauMasquageElement(
        fauxElement({
          balise: "A",
          attributs: { href: "mailto:jean.dupont@exemple.fr" },
        }),
      ),
    ).toBe(2);
    expect(
      niveauMasquageElement(
        fauxElement({ balise: "A", attributs: { href: "tel:+33612345678" } }),
      ),
    ).toBe(2);

    // Indices PII dans le texte des feuilles → Obscured (1).
    expect(
      niveauMasquageElement(fauxElement({ texte: "jean.dupont@exemple.fr" })),
    ).toBe(1);
    expect(
      niveauMasquageElement(fauxElement({ texte: "appeler le 06 12 34 56 78" })),
    ).toBe(1);

    // Éléments anodins → Plain (0) : aucun masque ajouté, privateMode suffit.
    expect(
      niveauMasquageElement(fauxElement({ texte: "Billetterie" })),
    ).toBe(0);
    expect(
      niveauMasquageElement(fauxElement({ balise: "INPUT", type: "text" })),
    ).toBe(0);

    // Fail-closed : un nœud dont l'analyse casse est masqué, jamais révélé.
    const capricieux = {
      tagName: "SVG",
      getAttribute: () => {
        throw new Error("nœud exotique");
      },
      children: [],
      textContent: "",
    } as unknown as Element;
    expect(niveauMasquageElement(capricieux)).toBe(2);
  });

  it("ne scanne pas le texte des éléments qui ont des enfants (borne de coût)", () => {
    expect(
      niveauMasquageElement(
        fauxElement({ texte: "jean.dupont@exemple.fr", enfants: 1 }),
      ),
    ).toBe(0);
  });

  it("ne scanne pas le texte au-delà de 200 caractères (borne de minimisation)", () => {
    const long = `contenu ${"x".repeat(200)} jean.dupont@exemple.fr`;
    expect(long.length).toBeGreaterThan(200);
    // privateMode masque déjà l'élément entier : pas d'analyse, donc Plain.
    expect(niveauMasquageElement(fauxElement({ texte: long }))).toBe(0);
  });
});
