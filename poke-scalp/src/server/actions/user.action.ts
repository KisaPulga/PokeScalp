"use server";

import { redirect } from "next/navigation";
import type { ActionResult } from "@/lib/action-result";
import { bienvenueSchema, changePasswordSchema, optionRandomSchema, updatePseudoSchema } from "@/schemas/auth.schema";
import { BusinessError } from "../error";
import { authService } from "../services/auth.service";
import { requireUser, userService } from "../services/user.service";
import { rafraichir } from "../rafraichir";
import { validated } from "./validated";

export async function updatePseudoAction(input: unknown): Promise<ActionResult<string>> {
  const user = await requireUser();
  const result = await validated(updatePseudoSchema, input, ({ pseudo }) => userService.updatePseudo(user.id, pseudo));
  if (result.ok) rafraichir();
  return result;
}

export async function changerRandomAction(input: unknown): Promise<ActionResult<boolean>> {
  const user = await requireUser();
  const result = await validated(optionRandomSchema, input, ({ actif }) => userService.changerRandom(user.id, actif));
  if (result.ok) rafraichir();
  return result;
}

// Page de bienvenue. En cas d'échec en route, elle peut être renvoyée telle quelle.
export async function terminerBienvenueAction(input: unknown): Promise<ActionResult> {
  const user = await requireUser();
  const result = await validated(bienvenueSchema, input, async ({ pseudo, random }) => {
    await userService.updatePseudo(user.id, pseudo);
    await userService.changerRandom(user.id, random);
    await authService.terminerEtape("bienvenue");
  });
  if (!result.ok) return result;

  rafraichir();
  redirect("/main");
}

// Arrivé dans le guide : la visite ne reviendra plus.
export async function terminerVisiteAction(): Promise<void> {
  await requireUser();
  await authService.terminerEtape("visite");
  rafraichir();
}

// Raccourci refait avec le nouveau logo : le message ne reviendra plus.
export async function terminerLogoAction(): Promise<void> {
  await requireUser();
  await authService.terminerEtape("logo");
  rafraichir();
}

export async function changePasswordAction(input: unknown): Promise<ActionResult> {
  const user = await requireUser();
  return validated(changePasswordSchema, input, async ({ current, password }) => {
    if (!user.email) throw new BusinessError("Aucun email associé à ce compte.");
    await authService.changePassword(user.email, current, password);
  });
}
