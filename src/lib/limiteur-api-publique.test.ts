import type { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  type ConfigDebit,
  consommer,
  DEFAUT_LECTURE,
  MAX_CLES_DEBIT,
  nombreClesDebit,
  reinitialiserDebit,
  TAILLE_JETON_MAX,
  verifierDebit,
} from "@/lib/limiteur-api-publique";

// Une `Request` HTTP suffit : `verifierDebit` ne lit que les en-têtes,
// aucun besoin d'un `NextRequest` complet (ni de route, ni de session).
function requete(enTetes: Record<string, string> = {}): NextRequest {
  return new Request("https://api.exemple.fr/api/public/lieux", {
    headers: enTetes,
  }) as unknown as NextRequest;
}

/** Jeton `Bearer <payload>.<signature>` dont le segment de données décodé
 *  contient un `clientId` (même format que les jetons Ed25519 de l'API
 *  publique, sans vérification de signature dans le limiteur). */
function jetonBearer(clientId: string): string {
  const donnees = Buffer.from(JSON.stringify({ clientId }), "utf8").toString(
    "base64url",
  );
  return `Bearer ${donnees}.signature`;
}

const RAPIDE: ConfigDebit = { maxRequetes: 3, fenetreMs: 60_000 };
const FENETRE_MS = 60_000;

describe("limiteur de l'API publique", () => {
  // La Map des compteurs est partagée entre les tests : on la vide avant
  // chacun pour éviter les fuites d'un test à l'autre.
  beforeEach(() => {
    reinitialiserDebit();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("consommer sous le seuil", () => {
    it("autorise chaque appel tant que la fenêtre n'est pas pleine", () => {
      const config: ConfigDebit = { maxRequetes: 5, fenetreMs: FENETRE_MS };
      // Chaque appel consomme une unité : les appels restants décroissent
      // jusqu'à 0, et le premier refus se produit pile à `maxRequetes`.
      for (let i = 1; i < config.maxRequetes; i += 1) {
        expect(consommer("test:sous-seuil", config)).toBe(true);
      }
      expect(nombreClesDebit()).toBe(1);
    });

    it("honore le quota par défaut de lecture (120 requêtes)", () => {
      for (let i = 0; i < DEFAUT_LECTURE.maxRequetes; i += 1) {
        expect(consommer("test:quota-defaut", DEFAUT_LECTURE)).toBe(true);
      }
      expect(consommer("test:quota-defaut", DEFAUT_LECTURE)).toBe(false);
    });
  });

  describe("consommer à l'atteinte du quota", () => {
    it("refuse à partir de la requête au-delà du quota, puis reste bloquée", () => {
      const config: ConfigDebit = { maxRequetes: 3, fenetreMs: FENETRE_MS };
      expect(consommer("test:quota", config)).toBe(true);
      expect(consommer("test:quota", config)).toBe(true);
      expect(consommer("test:quota", config)).toBe(true);
      // Fenêtre pleine : l'horodatage n'est pas ajouté, la clé reste
      // bloquée jusqu'à expiration de la fenêtre glissante.
      expect(consommer("test:quota", config)).toBe(false);
      expect(consommer("test:quota", config)).toBe(false);
    });
  });

  describe("quota personnalisé (second paramètre)", () => {
    it("applique le quota passé en configuration, pas le défaut", () => {
      const personnel: ConfigDebit = { maxRequetes: 2, fenetreMs: FENETRE_MS };
      expect(consommer("test:perso", personnel)).toBe(true);
      expect(consommer("test:perso", personnel)).toBe(true);
      expect(consommer("test:perso", personnel)).toBe(false);

      // Une autre clé avec le quota par défaut n'est pas impactée.
      expect(consommer("test:defaut", DEFAUT_LECTURE)).toBe(true);
    });
  });

  describe("isolation des clés", () => {
    it("ne confond pas deux clés indépendantes", () => {
      const config: ConfigDebit = { maxRequetes: 1, fenetreMs: FENETRE_MS };
      expect(consommer("test:isole:a", config)).toBe(true);
      expect(consommer("test:isole:a", config)).toBe(false);
      expect(consommer("test:isole:b", config)).toBe(true);
    });
  });

  describe("reinitialiserDebit", () => {
    it("vide tous les compteurs et rouvre les fenêtres", () => {
      const config: ConfigDebit = { maxRequetes: 1, fenetreMs: FENETRE_MS };
      expect(consommer("test:reset:1", config)).toBe(true);
      expect(consommer("test:reset:1", config)).toBe(false);
      expect(consommer("test:reset:2", config)).toBe(true);
      expect(nombreClesDebit()).toBe(2);

      reinitialiserDebit();

      expect(nombreClesDebit()).toBe(0);
      expect(consommer("test:reset:1", config)).toBe(true);
    });
  });

  describe("fenêtre glissante", () => {
    it("laisse retomber le compteur après expiration de la fenêtre", () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));

      const config: ConfigDebit = { maxRequetes: 2, fenetreMs: FENETRE_MS };
      expect(consommer("test:fenetre", config)).toBe(true);
      expect(consommer("test:fenetre", config)).toBe(true);
      expect(consommer("test:fenetre", config)).toBe(false);

      // Fenêtre glissante : passé `fenetreMs`, les horodatages expirent
      // et le compteur repart de zéro.
      vi.advanceTimersByTime(FENETRE_MS + 1);
      expect(consommer("test:fenetre", config)).toBe(true);
      expect(consommer("test:fenetre", config)).toBe(true);
      expect(consommer("test:fenetre", config)).toBe(false);
    });
  });

  describe("ipCliente", () => {
    it("retient la première valeur de x-forwarded-for, trimée", () => {
      const config: ConfigDebit = { maxRequetes: 2, fenetreMs: FENETRE_MS };
      const cle = "public:test:ip";

      expect(
        verifierDebit(
          requete({ "x-forwarded-for": "1.2.3.4, 10.0.0.1" }),
          cle,
          config,
        ),
      ).toBeNull();
      expect(
        verifierDebit(
          requete({ "x-forwarded-for": "1.2.3.4, 10.0.0.1" }),
          cle,
          config,
        ),
      ).toBeNull();
      // Fenêtre pleine pour 1.2.3.4 : la première valeur est retenue même
      // avec des espaces à rogner, la suite de la liste est ignorée.
      expect(
        verifierDebit(
          requete({ "x-forwarded-for": " 1.2.3.4 , 10.0.0.2" }),
          cle,
          config,
        )?.status,
      ).toBe(429);
      // Un autre client IP n'est pas pénalisé.
      expect(
        verifierDebit(requete({ "x-forwarded-for": "5.6.7.8" }), cle, config),
      ).toBeNull();
    });

    it("replie sur x-real-ip quand x-forwarded-for est absent", () => {
      const config: ConfigDebit = { maxRequetes: 2, fenetreMs: FENETRE_MS };
      const cle = "public:test:repli-real-ip";

      expect(
        verifierDebit(requete({ "x-real-ip": "203.0.113.7" }), cle, config),
      ).toBeNull();
      expect(
        verifierDebit(requete({ "x-real-ip": "203.0.113.7" }), cle, config),
      ).toBeNull();
      // Autre IP : clé neuve, toujours autorisée.
      expect(
        verifierDebit(requete({ "x-real-ip": "203.0.113.8" }), cle, config),
      ).toBeNull();
      // Même IP : fenêtre pleine.
      expect(
        verifierDebit(requete({ "x-real-ip": "203.0.113.7" }), cle, config)
          ?.status,
      ).toBe(429);
    });

    it("préfère x-forwarded-for à x-real-ip", () => {
      const config: ConfigDebit = { maxRequetes: 2, fenetreMs: FENETRE_MS };
      const cle = "public:test:priorite-entetes";

      expect(
        verifierDebit(
          requete({
            "x-forwarded-for": "198.51.100.9",
            "x-real-ip": "192.0.2.1",
          }),
          cle,
          config,
        ),
      ).toBeNull();
      expect(
        verifierDebit(
          requete({
            "x-forwarded-for": "198.51.100.9",
            "x-real-ip": "192.0.2.1",
          }),
          cle,
          config,
        ),
      ).toBeNull();
      // x-forwarded-for saturée : x-real-ip différent n'y change rien.
      expect(
        verifierDebit(
          requete({
            "x-forwarded-for": "198.51.100.9",
            "x-real-ip": "192.0.2.2",
          }),
          cle,
          config,
        )?.status,
      ).toBe(429);
      // Sans x-forwarded-for, x-real-ip devient la clé.
      expect(
        verifierDebit(requete({ "x-real-ip": "192.0.2.2" }), cle, config),
      ).toBeNull();
    });

    it("partage une seule clé neutre « inconnue » faute d'en-tête d'IP", () => {
      const config: ConfigDebit = { maxRequetes: 2, fenetreMs: FENETRE_MS };
      const cle = "public:test:inconnue";

      expect(verifierDebit(requete(), cle, config)).toBeNull();
      expect(verifierDebit(requete(), cle, config)).toBeNull();
      // Même sans IP : même clé, la fenêtre se remplit.
      expect(verifierDebit(requete(), cle, config)?.status).toBe(429);
      // Une IP identifiable ouvre une clé distincte.
      expect(
        verifierDebit(
          requete({ "x-forwarded-for": "192.0.2.55" }),
          cle,
          config,
        ),
      ).toBeNull();
    });
  });

  describe("verifierDebit", () => {
    it("renvoie null (aucun refus) sous le quota", () => {
      expect(
        verifierDebit(
          requete({ "x-forwarded-for": "10.1.1.1" }),
          "public:test:sous-quota",
          RAPIDE,
        ),
      ).toBeNull();
    });

    it("renvoie un 429 JSON avec Retry-After au-delà du quota", async () => {
      const cle = "public:test:429";
      expect(
        verifierDebit(requete({ "x-forwarded-for": "10.1.1.2" }), cle, RAPIDE),
      ).toBeNull();
      expect(
        verifierDebit(requete({ "x-forwarded-for": "10.1.1.2" }), cle, RAPIDE),
      ).toBeNull();
      expect(
        verifierDebit(requete({ "x-forwarded-for": "10.1.1.2" }), cle, RAPIDE),
      ).toBeNull();

      // 4e appel : la fenêtre (3 requêtes) est pleine.
      const refus = verifierDebit(
        requete({ "x-forwarded-for": "10.1.1.2" }),
        cle,
        RAPIDE,
      );
      expect(refus).not.toBeNull();
      expect(refus?.status).toBe(429);
      expect(refus?.headers.get("retry-after")).toBe("60");
      expect(refus?.headers.get("content-type")).toContain("application/json");
      expect(await refus?.json()).toEqual({
        error: "Trop de requêtes, réessayez plus tard",
      });
    });

    it("renvoie 431 sans consommer de compteur si Authorization est trop long", () => {
      const cle = "public:test:431";
      const refus = verifierDebit(
        requete({ authorization: `Bearer ${"a".repeat(TAILLE_JETON_MAX)}` }),
        cle,
        RAPIDE,
      );
      expect(refus?.status).toBe(431);
      // Aucun compteur ouvert : le refus précède tout consommement.
      expect(nombreClesDebit()).toBe(0);
    });

    it("ouvre une clé distincte par jeton Bearer, même IP", () => {
      const cle = "public:test:jetons-distincts";
      expect(
        verifierDebit(
          requete({
            "x-forwarded-for": "10.2.2.1",
            authorization: jetonBearer("client-a"),
          }),
          cle,
          RAPIDE,
        ),
      ).toBeNull();
      expect(
        verifierDebit(
          requete({
            "x-forwarded-for": "10.2.2.1",
            authorization: jetonBearer("client-b"),
          }),
          cle,
          RAPIDE,
        ),
      ).toBeNull();
      // 3 clés : IP + client-a + client-b (jetons indépendants).
      expect(nombreClesDebit()).toBe(3);
    });

    it("cumule les requêtes du même jeton, quelle que soit l'IP", () => {
      const cle = "public:test:jeton-cumul";
      // Même IP, même jeton : le compteur clientId s'accumule.
      expect(
        verifierDebit(
          requete({
            "x-forwarded-for": "10.2.2.3",
            authorization: jetonBearer("client-x"),
          }),
          cle,
          RAPIDE,
        ),
      ).toBeNull();
      expect(
        verifierDebit(
          requete({
            "x-forwarded-for": "10.2.2.3",
            authorization: jetonBearer("client-x"),
          }),
          cle,
          RAPIDE,
        ),
      ).toBeNull();
      expect(
        verifierDebit(
          requete({
            "x-forwarded-for": "10.2.2.3",
            authorization: jetonBearer("client-x"),
          }),
          cle,
          RAPIDE,
        ),
      ).toBeNull();
      // IP neuve mais même jeton déjà saturé → 429 (compteur partagé).
      expect(
        verifierDebit(
          requete({
            "x-forwarded-for": "10.2.2.4",
            authorization: jetonBearer("client-x"),
          }),
          cle,
          RAPIDE,
        )?.status,
      ).toBe(429);
      // Un autre jeton n'est pas pénalisé par la saturation du premier.
      expect(
        verifierDebit(
          requete({
            "x-forwarded-for": "10.2.2.4",
            authorization: jetonBearer("client-y"),
          }),
          cle,
          RAPIDE,
        ),
      ).toBeNull();
    });

    it("n'ouvre pas de clé clientId pour un jeton malformé", () => {
      const cle = "public:test:jeton-malforme";
      const malforme = `Bearer ${Buffer.from("hello", "utf8").toString("base64url")}`;
      expect(
        verifierDebit(
          requete({ "x-forwarded-for": "10.2.2.5", authorization: malforme }),
          cle,
          RAPIDE,
        ),
      ).toBeNull();
      // Une seule clé : l'IP, le segment de données n'est pas du JSON.
      expect(nombreClesDebit()).toBe(1);
    });
  });

  describe("plafond de compteurs", () => {
    it("exporte un plafond de clés strictement positif", () => {
      expect(Number.isInteger(MAX_CLES_DEBIT)).toBe(true);
      expect(MAX_CLES_DEBIT).toBeGreaterThan(0);
    });
  });
});
