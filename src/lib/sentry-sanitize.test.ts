import { describe, expect, it } from "vitest";
import {
  TAUX_ECHANTILLONNAGE_TRACES_DEFAUT,
  lireTauxEchantillonnageTraces,
  masquerEmail,
  masquerPiiTexte,
  masquerTelephone,
  sanitizerEventSentry,
  supprimerQueryStringUrl,
} from "./sentry-sanitize";

describe("supprimerQueryStringUrl", () => {
  it("supprime la query string et conserve le path (URL absolue)", () => {
    expect(supprimerQueryStringUrl("https://erp.example.com/api/contacts?email=a@b.com&token=secret")).toBe(
      "https://erp.example.com/api/contacts",
    );
  });

  it("supprime le hash aussi", () => {
    expect(supprimerQueryStringUrl("https://erp.example.com/page#section")).toBe(
      "https://erp.example.com/page",
    );
  });

  it("conserve une URL sans query", () => {
    expect(supprimerQueryStringUrl("https://erp.example.com/api/health")).toBe(
      "https://erp.example.com/api/health",
    );
  });

  it("coupe une URL relative au '?'", () => {
    expect(supprimerQueryStringUrl("/api/contacts?email=a@b.com")).toBe("/api/contacts");
  });

  it("retourne la chaîne vide si vide", () => {
    expect(supprimerQueryStringUrl("")).toBe("");
  });
});

describe("masquerEmail / masquerTelephone / masquerPiiTexte", () => {
  it("masque un email dans un texte", () => {
    expect(masquerEmail("Erreur pour jean.dupont@example.com lors du login")).toBe(
      "Erreur pour [email-masqué] lors du login",
    );
  });

  it("masque un numéro de téléphone français", () => {
    expect(masquerTelephone("Contact: +33 6 12 34 56 78")).toContain("[tel-masqué]");
    expect(masquerTelephone("Contact: +33 6 12 34 56 78")).not.toContain("12 34 56 78");
  });

  it("masque email et téléphone ensemble", () => {
    const resultat = masquerPiiTexte("Mail a@b.fr tel 0612345678");
    expect(resultat).not.toContain("a@b.fr");
    expect(resultat).toContain("[email-masqué]");
    expect(resultat).toContain("[tel-masqué]");
  });

  it("ne modifie pas un texte sans PII", () => {
    expect(masquerPiiTexte("Erreur interne serveur 500")).toBe("Erreur interne serveur 500");
  });
});

describe("sanitizerEventSentry", () => {
  it("masque un email dans le message et l'exception", () => {
    const event = {
      message: "Echec pour admin@test.fr",
      exception: { values: [{ type: "Error", value: "Utilisateur admin@test.fr introuvable" }] },
    };
    const resultat = sanitizerEventSentry(event);
    expect(resultat.message).toBe("Echec pour [email-masqué]");
    expect(resultat.exception?.values?.[0].value).toBe("Utilisateur [email-masqué] introuvable");
  });

  it("masque un téléphone dans le message", () => {
    const event = { message: "SMS échoué vers +33612345678" };
    const resultat = sanitizerEventSentry(event);
    expect(resultat.message).not.toContain("+33612345678");
    expect(resultat.message).toContain("[tel-masqué]");
  });

  it("supprime la query string de request.url et supprime query_string/cookies", () => {
    const event = {
      request: {
        url: "https://app.example.com/api/contacts?email=a@b.com&page=2",
        query_string: "email=a@b.com&page=2",
        cookies: "session=abc",
        headers: { authorization: "Bearer secret", "content-type": "application/json" },
      },
    };
    const resultat = sanitizerEventSentry(event);
    expect(resultat.request?.url).toBe("https://app.example.com/api/contacts");
    expect(resultat.request?.query_string).toBeUndefined();
    expect(resultat.request?.cookies).toBeUndefined();
    expect(resultat.request?.headers).toEqual({ "content-type": "application/json" });
  });

  it("supprime le user non pseudonymisé (pas d'id safe)", () => {
    const event = {
      user: { id: "42", email: "u@example.com", username: "jean", ip_address: "1.2.3.4" },
    };
    const resultat = sanitizerEventSentry(event);
    expect(resultat.user).toBeUndefined();
  });

  it("supprime le user dont l'id est un email", () => {
    const event = { user: { id: "personne@example.com" } };
    const resultat = sanitizerEventSentry(event);
    expect(resultat.user).toBeUndefined();
  });

  it("conserve uniquement l'id pseudonymisé (hex)", () => {
    const event = {
      user: { id: "a1b2c3d4", email: "u@example.com", username: "jean", ip_address: "1.2.3.4" },
    };
    const resultat = sanitizerEventSentry(event);
    expect(resultat.user).toEqual({ id: "a1b2c3d4" });
  });

  it("ne plante pas et ne crée pas de user quand absent", () => {
    const event: { message: string; user?: unknown } = { message: "Oups" };
    const resultat = sanitizerEventSentry(event);
    expect(resultat.user).toBeUndefined();
    expect(resultat.message).toBe("Oups");
  });

  it("est idempotent", () => {
    const event = {
      message: "Erreur admin@test.fr",
      request: { url: "https://x.test/a?b=1", query_string: "b=1" },
      user: { id: "deadbeef", email: "x@y.com" },
      breadcrumbs: [{ message: "clic sur a@b.fr", data: { email: "a@b.fr" } }],
    };
    const uneFois = sanitizerEventSentry(structuredClone(event));
    const deuxFois = sanitizerEventSentry(structuredClone(uneFois));
    expect(deuxFois).toEqual(uneFois);
  });

  it("masque les PII dans les breadcrumbs", () => {
    const event = {
      breadcrumbs: [
        { message: "Envoi à client@test.fr", data: { to: "client@test.fr", tel: "0611223344" } },
      ],
    };
    const resultat = sanitizerEventSentry(event);
    expect(resultat.breadcrumbs?.[0].message).toBe("Envoi à [email-masqué]");
    expect((resultat.breadcrumbs?.[0].data as Record<string, unknown>).to).toBe("[email-masqué]");
    expect(String((resultat.breadcrumbs?.[0].data as Record<string, unknown>).tel)).toContain("[tel-masqué]");
  });

  it("sanitise la transaction (URL + PII)", () => {
    const event = { transaction: "GET /api/users?email=a@b.com" };
    const resultat = sanitizerEventSentry(event);
    expect(resultat.transaction).toBe("GET /api/users");
  });

  it("supprime server_name (conservateur)", () => {
    const event = { server_name: "host-interne-01", message: "ok" };
    const resultat = sanitizerEventSentry(event);
    expect(resultat.server_name).toBeUndefined();
  });

  it("sanitise logentry et extra", () => {
    const event = {
      logentry: { message: "fail a@b.com", formatted: "fail a@b.com", params: ["a@b.com"] },
      extra: { email: "a@b.com", token: "abc" },
    };
    const resultat = sanitizerEventSentry(event);
    expect(resultat.logentry?.message).toBe("fail [email-masqué]");
    expect(resultat.logentry?.formatted).toBe("fail [email-masqué]");
    expect(resultat.logentry?.params?.[0]).toBe("[email-masqué]");
    expect((resultat.extra as Record<string, unknown>).email).toBe("[email-masqué]");
    expect((resultat.extra as Record<string, unknown>).token).toBe("[masqué]");
  });
});

describe("lireTauxEchantillonnageTraces", () => {
  it("retourne 0.1 par défaut quand absent", () => {
    expect(lireTauxEchantillonnageTraces(undefined)).toBe(TAUX_ECHANTILLONNAGE_TRACES_DEFAUT);
    expect(lireTauxEchantillonnageTraces("")).toBe(0.1);
  });

  it("respecte une valeur env valide", () => {
    expect(lireTauxEchantillonnageTraces("0")).toBe(0);
    expect(lireTauxEchantillonnageTraces("0.25")).toBe(0.25);
    expect(lireTauxEchantillonnageTraces("1")).toBe(1);
  });

  it("retombe sur le défaut si invalide", () => {
    expect(lireTauxEchantillonnageTraces("abc")).toBe(0.1);
    expect(lireTauxEchantillonnageTraces("-1")).toBe(0.1);
    expect(lireTauxEchantillonnageTraces("2")).toBe(0.1);
  });
});
