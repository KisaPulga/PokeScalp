import type { NextRequest } from "next/server";
import { jetonCotesSchema } from "@/schemas/cote.schema";
import { notificationService } from "@/server/services/notification.service";
import { releveService } from "@/server/services/releve.service";

export const maxDuration = 300;

// Relevé des prix du marché, lancé tous les matins par Vercel (vercel.json), qui envoie CRON_SECRET dans
// « Authorization: Bearer ... ». Ce secret est le jeton créé dans la page Admin : la base le vérifie aussi.
export async function GET(request: NextRequest) {
  const jeton = jetonCotesSchema.safeParse(process.env.CRON_SECRET);
  if (!jeton.success || request.headers.get("authorization") !== `Bearer ${jeton.data}`) {
    return Response.json({ erreur: "Jeton invalide" }, { status: 401 });
  }
  try {
    const bilan = await releveService.relever(jeton.data, 220_000);
    // Une panne des notifications ne fait pas échouer le relevé.
    const prevenus = await notificationService.prevenir(jeton.data).catch((e) => {
      console.error("Notifications non envoyées", e);
      return 0;
    });
    const demandes = await notificationService.annoncerDemandes(jeton.data).catch((e) => {
      console.error("Demandes d'amis non annoncées", e);
      return 0;
    });
    console.log("Prix relevés", bilan, "personnes prévenues", prevenus, "demandes d'amis annoncées à", demandes);
    return Response.json({ ...bilan, prevenus, demandes }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) {
    console.error(e);
    return Response.json({ erreur: "Relevé interrompu" }, { status: 500 });
  }
}
