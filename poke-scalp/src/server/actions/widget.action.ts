"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import { requireUser } from "../services/user.service";
import { widgetService } from "../services/widget.service";
import { validated } from "./validated";

export async function creerJetonWidgetAction(): Promise<ActionResult<string>> {
  await requireUser();
  const result = await validated(z.undefined(), undefined, () => widgetService.creerJeton());
  if (result.ok) revalidatePath("/widgets");
  return result;
}

export async function supprimerJetonWidgetAction(): Promise<ActionResult> {
  await requireUser();
  const result = await validated(z.undefined(), undefined, () => widgetService.supprimerJeton());
  if (result.ok) revalidatePath("/widgets");
  return result;
}
