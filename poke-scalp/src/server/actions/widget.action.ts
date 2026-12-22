"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import { requireUser } from "../services/user.service";
import { widgetService } from "../services/widget.service";
import { validated } from "./validated";

// Le widget s'installe depuis le profil et depuis le guide.
function rafraichirPages() {
  revalidatePath("/profil");
  revalidatePath("/guide");
}

export async function creerJetonWidgetAction(): Promise<ActionResult<string>> {
  await requireUser();
  const result = await validated(z.undefined(), undefined, () => widgetService.creerJeton());
  if (result.ok) rafraichirPages();
  return result;
}

export async function supprimerJetonWidgetAction(): Promise<ActionResult> {
  await requireUser();
  const result = await validated(z.undefined(), undefined, () => widgetService.supprimerJeton());
  if (result.ok) rafraichirPages();
  return result;
}
