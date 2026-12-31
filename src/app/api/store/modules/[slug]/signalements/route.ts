import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { modules, modulesSignalements } from "@/db/schema";
import { enregistrerEchec, estLimite } from "@/lib/limiteur";
import {
  lireCorps,
  signalementModuleSchema,
  validerCorps,
} from "@/lib/validation";

// Plafond de signalements par IP : 5 tentatives / 15 min, le plafond et la
// fenêtre de src/lib/limiteur.ts (lock T-024, appel en lecture seule, non
// modifiable). `retry-after` borne l'attente avant un nouvel essai : 900 s,
// miroir de FENETRE_MS non exportée par le limiteur.
const DELAI_REPRISE_S = 900;

// IP cliente pour la clé du limiteur (même logique que
// src/app/api/auth/login/route.ts) : x-forwarded-for peut contenir une
// liste "client, proxy1, proxy2", on ne garde que la première valeur.
// Repli sur x-real-ip, puis sur une valeur neutre pour ne jamais bloquer
// un visiteur faute d'IP identifiable.
function ipCliente(request: NextRequest): string {
  const xForwardedFor = request.headers.get("x-forwarded-for");
  if (xForwardedFor) {
    const premiere = xForwardedFor.split(",")[0]?.trim();
    if (premiere) return premiere;
  }
  return request.headers.get("x-real-ip")?.trim() || "inconnue";
}

// Signaler un module publié : public, pas de session requise (n'importe
// quel visiteur du store doit pouvoir signaler un module problématique).
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;

  // Rate-limit avant toute lecture du corps ou accès à la base : chaque
  // tentative est comptée (valide ou non) pour freiner l'envoi massif de
  // signalements, y compris avec des corps invalides. Dégradation
  // silencieuse impossible ici : le limiteur n'a aucune configuration.
  const cle = `store:signalement:${ipCliente(request)}`;
  if (await estLimite(cle)) {
    return NextResponse.json(
      { error: "Trop de signalements, réessayez plus tard." },
      { status: 429, headers: { "retry-after": String(DELAI_REPRISE_S) } },
    );
  }
  await enregistrerEchec(cle);

  const [module_] = await db
    .select({ id: modules.id, statut: modules.statut })
    .from(modules)
    .where(eq(modules.slug, slug))
    .limit(1);
  // Seuls les modules publiés (approuvés) acceptent un signalement. Le
  // même 404 "Introuvable" que pour un module absent : pas d'oracle sur
  // les modules soumis/en revue/rejetés/suspendus.
  if (!module_ || module_.statut !== "approuve") {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json(
      { error: lecture.erreur },
      { status: lecture.statut },
    );
  }

  const validation = validerCorps(signalementModuleSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  const donnees = validation.donnees;

  const [signalement] = await db
    .insert(modulesSignalements)
    .values({
      moduleId: module_.id,
      emailSignalant: donnees.emailSignalant || null,
      motif: donnees.motif,
      description: donnees.description ?? null,
    })
    .returning();

  return NextResponse.json(signalement, { status: 201 });
}
