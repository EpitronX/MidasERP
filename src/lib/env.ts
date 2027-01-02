import { type ZodType, z } from "zod";

// Validation des variables d'environnement (Phase 1, P1.6).
//
// Regles :
// - une variable absente, vide ou sentinel placeholder reste optionnelle :
//   les integrations optionnelles degradent silencieusement (regle produit) ;
// - une variable presente mais mal formee leve une ErreurConfiguration au
//   demarrage du serveur Node, avec le nom de la variable en clair ;
// - la lecture est paresseuse : `next build` et `npm test` continuent de
//   fonctionner sans `.env` ni base.

// Sentinelles placeholder connues (valeurs "configurees mais factices").
// Normalisees a `undefined` pour forcer une degradation silencieuse propre
// des modules optionnels (sinon un placeholder non vide est detecte comme
// "configure" et provoque des echecs runtime / appels reseau inutiles).
// Inventaire : demo_placeholder (compose demo), changez-moi/changeme/
// votre_secret/votre-cle/example/todo/xxx/tbd/placeholder (conventions).
const TOKENS_SENTINELLES = [
  "demo_placeholder",
  "changez-moi",
  "changez_moi",
  "changeme",
  "votre_secret",
  "votre-secret",
  "votre_cle",
  "votre-cle",
  "your_secret",
  "your-secret",
  "example",
  "todo",
  "tbd",
  "xxx",
  "placeholder",
] as const;

export function estSentinelleEnv(valeur: unknown): boolean {
  if (typeof valeur !== "string") return false;
  const normalisee = valeur.trim().toLowerCase();
  if (normalisee.length === 0) return false;
  return TOKENS_SENTINELLES.some((jeton) => normalisee.includes(jeton));
}

// Normalise une valeur d'env : vide ou sentinel placeholder => undefined.
const vide = (valeur: unknown) => {
  if (typeof valeur !== "string") return valeur;
  const nettoyee = valeur.trim();
  if (nettoyee === "") return undefined;
  if (estSentinelleEnv(nettoyee)) return undefined;
  return valeur;
};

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

// Variables requises : leur absence (ou sentinel) fait echouer le boot en
// production. Les optionnelles ne bloquent jamais le demarrage.
const VARIABLES_REQUISES = new Set(["DATABASE_URL", "SESSION_SECRET"]);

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
      `Variables d'environnement invalides: ${details}. Voir .env.example pour le format attendu.`,
    );
  }
  return resultat.data;
}

// Normalise les sentinelles placeholder dans process.env en place, pour que
// les modules qui lisent process.env directement (stripe, whatsapp, etc.)
// voient `undefined` au lieu d'un placeholder "configure mais factice".
// Securite : ne fait RIEN en test pour ne pas polluer les stubs Vitest.
export function normaliserSentinellesProcessEnv(
  source: Record<string, string | undefined> = process.env,
): string[] {
  const normalisees: string[] = [];
  for (const [cle, valeur] of Object.entries(source)) {
    if (typeof valeur === "string" && estSentinelleEnv(valeur)) {
      delete source[cle];
      normalisees.push(cle);
    }
  }
  return normalisees;
}

// Appelee au demarrage du runtime Node (src/instrumentation.ts).
// - Normalise les sentinelles placeholder (demo) -> undefined.
// - Ne bloque JAMAIS sur une variable optionnelle mal formee/absente
//   (degradation silencieuse, warning logue).
// - En production, echoue UNIQUEMENT si une variable REQUISE est manquante
//   ou invalide (DATABASE_URL, SESSION_SECRET). Message FR clair + hint.
export function verifierEnvAuDemarrage(): void {
  if (process.env.NODE_ENV === "test") return;

  const estProduction = process.env.NODE_ENV === "production";

  // 1) Normaliser les sentinelles placeholder en place (demo sans cles).
  const sentinelles = normaliserSentinellesProcessEnv(process.env);
  if (sentinelles.length > 0) {
    console.warn(
      `[env] Valeurs placeholder detectees et ignorees (degradation silencieuse) : ${sentinelles.join(", ")}. ` +
        "Definissez une vraie valeur ou laissez vide. Voir .env.example.",
    );
  }

  // 2) Valider le schema complet.
  const resultat = schemaEnv.safeParse(process.env);
  if (!resultat.success) {
    const issues = resultat.error.issues;
    const cheminsRequisInvalides = issues
      .map((p) => p.path.join("."))
      .filter((nom) => VARIABLES_REQUISES.has(nom));
    const details = issues
      .map(
        (probleme) =>
          `${probleme.path.join(".") || "environnement"}: ${probleme.message}`,
      )
      .join(" ; ");

    if (estProduction && cheminsRequisInvalides.length > 0) {
      // Variable REQUISE invalide (ex. SESSION_SECRET trop faible/placeholder) :
      // crash explicite, pas de stack brute inutile.
      throw new ErreurConfiguration(
        `Configuration invalide au demarrage : ${details}. ` +
          "Corrigez les variables requises (SESSION_SECRET, DATABASE_URL). Voir .env.example.",
      );
    }

    // Optionnelles mal formees : warning, pas de crash (degradation).
    console.warn(
      `[env] Variables d'environnement optionnelles invalides (ignorees, degradation silencieuse) : ${details}. ` +
        "Voir .env.example pour le format attendu.",
    );
    // On continue : les optionnelles invalides seront lues comme undefined
    // par les modules (normalisation sentinel deja faite, et les modules
    // doivent degrader). Pas de crash.
  }

  const env = resultat.success ? resultat.data : lireEnvBestEffort(process.env);

  // 3) Verifier la presence des variables requises.
  const manquantes = [
    !env.DATABASE_URL ? "DATABASE_URL" : null,
    !env.SESSION_SECRET ? "SESSION_SECRET" : null,
  ].filter((nom): nom is string => nom !== null);

  if (manquantes.length > 0) {
    const message =
      `Configuration manquante au demarrage : ${manquantes.join(", ")}. ` +
      "Definissez ces variables dans votre fichier .env (voir .env.example). " +
      "L'application ne peut pas demarrer sans base de donnees ni secret de session.";
    if (estProduction) {
      throw new ErreurConfiguration(message);
    }
    console.warn(`[env] ${message}`);
  }
}

// Lecture best-effort : retourne les valeurs valides et ignore les champs
// invalides (convertis en undefined). Utilise uniquement quand le schema
// complet echoue sur des optionnelles non requises en prod.
function lireEnvBestEffort(
  source: Record<string, string | undefined>,
): Env {
  const brut = { ...source };
  // Retirer les cles qui font echouer le parse pour obtenir un objet partiel.
  for (let i = 0; i < 5; i++) {
    const resultat = schemaEnv.safeParse(brut);
    if (resultat.success) return resultat.data;
    let modifie = false;
    for (const issue of resultat.error.issues) {
      const cle = issue.path[0];
      if (typeof cle === "string" && !VARIABLES_REQUISES.has(cle)) {
        delete brut[cle];
        modifie = true;
      }
    }
    if (!modifie) break;
  }
  // Dernier recours : objet vide parse (tout optionnel).
  const videParse = schemaEnv.safeParse({});
  if (videParse.success) return videParse.data;
  // Ne devrait pas arriver (schema tout-optionnel), mais securite.
  throw new ErreurConfiguration(
    "Configuration invalide au demarrage. Verifiez vos variables d'environnement (voir .env.example).",
  );
}
