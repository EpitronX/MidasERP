import { describe, it, expect, afterEach, vi } from "vitest";
import {
  construireMessageFeedback,
  estNotificationFeedbackConfiguree,
  notifierNouveauFeedback,
} from "./notification-feedback";

const ENV_CLES = [
  "BREVO_CLE_API_TRANSACTIONNEL",
  "FEEDBACK_EMAIL_DESTINATAIRE",
  "FEEDBACK_EMAIL_EXPEDITEUR",
] as const;

afterEach(() => {
  for (const cle of ENV_CLES) delete process.env[cle];
  vi.unstubAllGlobals();
});

describe("estNotificationFeedbackConfiguree", () => {
  it("retourne false si rien n'est configuré", () => {
    expect(estNotificationFeedbackConfiguree()).toBe(false);
  });

  it("retourne false s'il manque le destinataire", () => {
    process.env.BREVO_CLE_API_TRANSACTIONNEL = "cle";
    expect(estNotificationFeedbackConfiguree()).toBe(false);
  });

  it("retourne true si la clé API et le destinataire sont présents", () => {
    process.env.BREVO_CLE_API_TRANSACTIONNEL = "cle";
    process.env.FEEDBACK_EMAIL_DESTINATAIRE = "equipe@exemple.fr";
    expect(estNotificationFeedbackConfiguree()).toBe(true);
  });
});

describe("construireMessageFeedback", () => {
  it("inclut l'auteur, la page et la description", () => {
    const { sujet, corps } = construireMessageFeedback({
      titre: "Retour utilisateur",
      description: "Le bouton est trop discret.",
      page: "/evenements",
      auteurNom: "Alice",
      auteurEmail: "alice@exemple.fr",
    });

    expect(sujet).toContain("Retour utilisateur");
    expect(corps).toContain("Alice (alice@exemple.fr)");
    expect(corps).toContain("/evenements");
    expect(corps).toContain("Le bouton est trop discret.");
  });

  it("gère l'absence d'auteur, de page et de description", () => {
    const { corps } = construireMessageFeedback({
      titre: "Retour utilisateur",
      description: null,
      page: null,
      auteurNom: null,
      auteurEmail: null,
    });

    expect(corps).toContain("utilisateur inconnu");
    expect(corps).toContain("(pas de détail renseigné)");
    expect(corps).not.toContain("Page :");
  });
});

// Garanties T-053 : l'appel sortant vers Brevo est borné par un délai et
// toute erreur (y compris le timeout) reste avalée (D13 : la route
// appelante ne doit jamais échouer à cause de la notification).
describe("T-053 — timeout de l'appel Brevo", () => {
  const configurer = () => {
    process.env.BREVO_CLE_API_TRANSACTIONNEL = "cle";
    process.env.FEEDBACK_EMAIL_DESTINATAIRE = "equipe@exemple.fr";
  };

  it("transmet un AbortSignal au fetch", async () => {
    configurer();
    const fetchSimule = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchSimule);

    await notifierNouveauFeedback({
      titre: "Retour",
      description: null,
      page: null,
      auteurNom: null,
      auteurEmail: null,
    });

    expect(fetchSimule).toHaveBeenCalledTimes(1);
    const signal = fetchSimule.mock.calls[0][1].signal as AbortSignal;
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(signal.aborted).toBe(false);
  });

  it("avale une erreur de timeout sans propager l'exception", async () => {
    configurer();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(
        new DOMException("The operation was aborted due to timeout", "TimeoutError"),
      ),
    );
    const spyConsole = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(
      notifierNouveauFeedback({
        titre: "Retour",
        description: null,
        page: null,
        auteurNom: null,
        auteurEmail: null,
      }),
    ).resolves.toBeUndefined();

    expect(spyConsole).toHaveBeenCalledTimes(1);
    spyConsole.mockRestore();
  });
});
