import { type ZodType, z } from "zod";

// Validation des variables d'environnement (Phase 1, P1.6).
//
// Regles :
// - une variable absente ou vide reste optionnelle : les integrations
//   optionnelles degradent silencieusement (regle produit du depot) ;
// - une variable presente mais mal formee leve une ErreurConfiguration au
//   demarrage du serveur Node, avec le nom de la variable en clair ;
// - la lecture est paresseuse : `next build` et `npm test` continuent de
//   fonctionner sans `.env` ni base.
const vide = (valeur: unknown) =>
  typeof valeur === "string" && valeur.trim() === "" ? undefined : valeur;

const optionnel = <T extends ZodType>(schema: T) =>
  z.preprocess(vide, schema.optional());

const texte = optionnel(z.string());
const entierPositif = optionnel(
  z.string().regex(/^\d+$/, "entier positif attendu"),
);
const booleen = optionnel(z.enum(["true", "false"]));
const taux = optionnel(
  z.string().regex(/^(0(\.\d+)?|1(\.0+)?)$/, "nombre entre 0 et 1 attendu"),
);
const urlHttp = optionnel(
  z.string().regex(/^https?:\/\//, "URL http(s) attendue"),
);

// Placeholders connus (valeurs publiques de .env.example) rejetes pour les secrets.
const PLACEHOLDERS_SECRETS = [
  "changez-moi",
  "votre_secret",
  "changeme",
  "example",
  "secret",
];
const secret = optionnel(
  z
    .string()
    .min(16, "au moins 16 caracteres attendus")
    .refine(
      (valeur) =>
        !PLACEHOLDERS_SECRETS.some((jeton) =>
          valeur.toLowerCase().includes(jeton),
        ),
      "valeur placeholder ou trop faible interdite",
    ),
);

const urlPostgres = optionnel(
  z.string().regex(/^postgres(ql)?:\/\//, "URL PostgreSQL attendue"),
);
const sujetVapid = optionnel(
  z.string().regex(/^(mailto:|https:\/\/)/, "mailto: ou URL https attendue"),
);

export const schemaEnv = z
  .looseObject({
    NODE_ENV: optionnel(z.enum(["development", "test", "production"])),
    DATABASE_URL: urlPostgres,
    DB_PASSWORD: secret,
    SESSION_SECRET: secret,

    // Registre central et conteneur client.
    CLES_API_CLE_INTERNE: secret,
    REGISTRE_SECRET: secret,
    REGISTRE_URL: urlHttp,
    CLIENT_ID: texte,
    API_PUBLIQUE_CLE_PRIVEE: texte,
    API_PUBLIQUE_CLE_PUBLIQUE: texte,
    WEBHOOKS_DISPATCH_SECRET: texte,
    VITRINE_PORTFOLIO_ACTIVE: booleen,
    VITRINE_LANGUES_CIBLES: texte,
    INTERFACE_LANGUES_CIBLES: texte,

    // Quotas et plafonds par palier.
    PLAFOND_CONTACTS_EMAIL: entierPositif,
    PLAFOND_PAGES_PUBLIQUES: entierPositif,
    PAGES_PUBLIQUES_MAX_PHOTOS: entierPositif,
    PAGES_PUBLIQUES_MAX_MO: entierPositif,
    PAGES_PUBLIQUES_EXPIRATION_JOURS: entierPositif,
    PLAFOND_DOCUMENTS_MO: entierPositif,
    PLAFOND_DOCUMENTS_NOMBRE: entierPositif,
    MASQUER_BADGE_MIDASERP: booleen,

    // Stripe.
    STRIPE_SECRET_KEY: texte,
    STRIPE_WEBHOOK_SECRET: texte,
    STRIPE_RENOUVELLEMENT_MONTANT_CENTIMES: entierPositif,
    STRIPE_RENOUVELLEMENT_DEVISE: texte,

    // Brevo, feedback, prospection.
    BREVO_QUOTA_CLE_INTERNE: secret,
    BREVO_CLE_API_TRANSACTIONNEL: texte,
    FEEDBACK_EMAIL_DESTINATAIRE: texte,
    FEEDBACK_EMAIL_EXPEDITEUR: texte,
    CONNECTEURS_PROSPECTION_CLE: texte,

    // Feature flags et traductions.
    UNLEASH_URL: urlHttp,
    UNLEASH_API_TOKEN: texte,
    DEEPL_API_KEY: texte,

    // Notifications push.
    VAPID_PUBLIC_KEY: texte,
    VAPID_PRIVATE_KEY: texte,
    VAPID_SUBJECT: sujetVapid,

    // Observabilite.
    SENTRY_DSN: texte,
    NEXT_PUBLIC_SENTRY_DSN: texte,
    SENTRY_ENVIRONMENT: texte,
    NEXT_PUBLIC_SENTRY_ENVIRONMENT: texte,
    SENTRY_RELEASE: texte,
    NEXT_PUBLIC_SENTRY_RELEASE: texte,
    SENTRY_TRACES_SAMPLE_RATE: taux,
    NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE: taux,
    NEXT_PUBLIC_OPENREPLAY_PROJECT_KEY: texte,
    NEXT_PUBLIC_OPENREPLAY_INGEST_POINT: texte,

    // Hygiene serveur.
    PURGE_EXPORTS_HEURES: entierPositif,
    PURGE_ORPHELINS_HEURES: entierPositif,
    PURGE_LOGS_HEURES: entierPositif,

    // Sauvegarde chiffree.
    SAUVEGARDE_AGE_CLE_PUBLIQUE: texte,
    SAUVEGARDE_S3_ENDPOINT: texte,
    SAUVEGARDE_S3_BUCKET: texte,
    SAUVEGARDE_S3_REGION: texte,
    SAUVEGARDE_S3_ACCESS_KEY_ID: texte,
    SAUVEGARDE_S3_SECRET_ACCESS_KEY: texte,

    // Stockage documentaire (MinIO).
    MINIO_ENDPOINT: texte,
    MINIO_PORT: entierPositif,
    MINIO_USE_SSL: booleen,
    MINIO_ACCESS_KEY: texte,
    MINIO_SECRET_KEY: texte,
    MINIO_BUCKET_DOCUMENTS: texte,

    // Signature et WhatsApp.
    UNIVERSIGN_API_KEY: texte,
    UNIVERSIGN_API_URL: urlHttp,
    WHATSAPP_PHONE_NUMBER_ID: texte,
    WHATSAPP_TOKEN: texte,

    // Divers exploitation.
    MODERATEUR_EMAIL: texte,
  })
  .superRefine((donnees, contexte) => {
    // En production, les URL S2S/API ne doivent pas transiter en clair.
    if (donnees.NODE_ENV !== "production") return;
    const champsUrl = [
      "REGISTRE_URL",
      "UNLEASH_URL",
      "UNIVERSIGN_API_URL",
    ] as const;
    for (const champ of champsUrl) {
      const valeur = donnees[champ];
      if (typeof valeur !== "string") continue;
      if (
        /^http:\/\//.test(valeur) &&
        !/^http:\/\/(localhost|127\.0\.0\.1)([:/]|$)/.test(valeur)
      ) {
        contexte.addIssue({
          code: "custom",
          path: [champ],
          message:
            "HTTPS requis en production (http:// interdit hors localhost)",
        });
      }
    }
  });

export type Env = z.infer<typeof schemaEnv>;

export class ErreurConfiguration extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ErreurConfiguration";
  }
}

export function lireEnv(
  source: Record<string, string | undefined> = process.env,
): Env {
  const resultat = schemaEnv.safeParse(source);
  if (!resultat.success) {
    const details = resultat.error.issues
      .map(
        (probleme) =>
          `${probleme.path.join(".") || "environnement"}: ${probleme.message}`,
      )
      .join(" ; ");
    throw new ErreurConfiguration(
      `Variables d'environnement invalides: ${details}`,
    );
  }
  return resultat.data;
}

// Appelee au demarrage du runtime Node (src/instrumentation.ts). Ne bloque
// jamais sur une variable absente (build sans .env, conteneur sans
// integration optionnelle), mais echoue vite sur une valeur mal formee.
export function verifierEnvAuDemarrage(): void {
  if (process.env.NODE_ENV === "test") return;

  const estProduction = process.env.NODE_ENV === "production";

  let env: Env;
  try {
    env = lireEnv();
  } catch (erreur) {
    const message = erreur instanceof Error ? erreur.message : String(erreur);
    if (estProduction) {
      throw erreur instanceof ErreurConfiguration
        ? erreur
        : new ErreurConfiguration(message);
    }
    console.warn(`[env] ${message}`);
    return;
  }

  const manquantes = [
    !env.DATABASE_URL ? "DATABASE_URL" : null,
    !env.SESSION_SECRET ? "SESSION_SECRET" : null,
  ].filter((nom): nom is string => nom !== null);

  if (manquantes.length > 0) {
    const message =
      `[env] Variables manquantes: ${manquantes.join(", ")}. ` +
      "L'application echouera a la premiere utilisation de la base ou de la session.";
    if (estProduction) {
      throw new ErreurConfiguration(message);
    }
    console.warn(message);
  }
}
