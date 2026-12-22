import type { NextRequest } from "next/server";
import { jetonWidgetSchema } from "@/schemas/widget.schema";
import { widgetService } from "@/server/services/widget.service";

// Totaux affichés par le widget iPhone (public/widget-iphone.js).
// Pas de session : le jeton créé dans le profil est envoyé dans « Authorization: Bearer ... ».
export async function GET(request: NextRequest) {
  const jeton = jetonWidgetSchema.safeParse(request.headers.get("authorization")?.replace(/^Bearer /i, ""));
  if (!jeton.success) return reponse({ erreur: "Jeton invalide" }, 401);

  try {
    const stats = await widgetService.getStats(jeton.data);
    return stats ? reponse(stats, 200) : reponse({ erreur: "Jeton invalide" }, 401);
  } catch (e) {
    console.error(e);
    return reponse({ erreur: "Service indisponible" }, 503);
  }
}

function reponse(corps: object, status: number) {
  return Response.json(corps, { status, headers: { "Cache-Control": "private, no-store" } });
}
