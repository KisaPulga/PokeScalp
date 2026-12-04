"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import { changePasswordSchema, updatePseudoSchema } from "@/schemas/auth.schema";
import { BusinessError } from "../error";
import { authService } from "../services/auth.service";
import { requireUser, userService } from "../services/user.service";
import { validated } from "./validated";

export async function updatePseudoAction(input: unknown): Promise<ActionResult<string>> {
  const user = await requireUser();
  const result = await validated(updatePseudoSchema, input, ({ pseudo }) => userService.updatePseudo(user.id, pseudo));
  if (result.ok) revalidatePath("/", "layout");
  return result;
}

export async function changePasswordAction(input: unknown): Promise<ActionResult> {
  const user = await requireUser();
  return validated(changePasswordSchema, input, async ({ current, password }) => {
    if (!user.email) throw new BusinessError("Aucun email associé à ce compte.");
    await authService.changePassword(user.email, current, password);
  });
}
