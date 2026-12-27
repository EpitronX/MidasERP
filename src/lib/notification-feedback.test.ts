import { describe, it, expect, afterEach } from "vitest";
import {
  construireMessageFeedback,
  estNotificationFeedbackConfiguree,
} from "./notification-feedback";

const ENV_CLES = [
  "BREVO_CLE_API_TRANSACTIONNEL",
  "FEEDBACK_EMAIL_DESTINATAIRE",
  "FEEDBACK_EMAIL_EXPEDITEUR",
] as const;

afterEach(() => {
  for (const cle of ENV_CLES) delete process.env[cle];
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
