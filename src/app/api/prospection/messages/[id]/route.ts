import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifierDroit } from "@/lib/autorisation";
import { validerCorps } from "@/lib/validation";
import {
  marquerReponseRecue,
  relancerManuellement,
  annulerRelance,
} from "@/lib/prospection";

// Actions de la zone de pilotage sur un message de prospection (D5) :
// marquer une réponse reçue, relancer manuellement après un blocage de
// plateforme, ou annuler. Jamais un envoi automatique : seule
// traiterRelancesDues (planifiée) décide d'une relance automatique, et
// uniquement pour l'e-mail (voir src/lib/prospection.ts).
const actionSchema = z.object({
  action: z.enum(["marquer_repondu", "relancer_manuellement", "annuler"]),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "messagesProspection", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const validation = validerCorps(actionSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  switch (validation.donnees.action) {
    case "marquer_repondu":
      await marquerReponseRecue(id);
      break;
    case "relancer_manuellement":
      await relancerManuellement(id);
      break;
    case "annuler":
      await annulerRelance(id);
      break;
  }

  return NextResponse.json({ ok: true });
}
