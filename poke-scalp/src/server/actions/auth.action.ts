"use server";

import { redirect } from "next/navigation";
import type { ActionResult } from "@/lib/action-result";
import { endpointSchema } from "@/schemas/notification.schema";
import {
  forgotPasswordSchema,
  pseudoSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
  type ForgotPasswordInput,
  type ResetPasswordInput,
  type SignInInput,
  type SignUpInput,
} from "@/schemas/auth.schema";
import { notificationService } from "../services/notification.service";
import { authService } from "../services/auth.service";
import { requireUser } from "../services/user.service";
import { rafraichir } from "../rafraichir";
import { getOrigin } from "../request";
import { validated } from "./validated";

// Page vers laquelle renvoie un lien reçu par email, après passage par /auth/confirm.
async function confirmUrl(next: string) {
  return `${await getOrigin()}/auth/confirm?next=${encodeURIComponent(next)}`;
}

export async function signInAction(input: SignInInput): Promise<ActionResult<boolean>> {
  const result = await validated(signInSchema, input, ({ email, password }) => authService.signIn(email, password));
  if (!result.ok) return result;

  rafraichir();
  redirect(result.data ? "/bienvenue" : "/main");
}

export async function signUpAction(input: SignUpInput): Promise<ActionResult> {
  return validated(signUpSchema, input, async ({ email, password }) =>
    authService.signUp(email, password, await confirmUrl("/main"))
  );
}

// Vérification du pseudo pendant la saisie. null = format invalide (rien à afficher).
export async function checkPseudoAction(pseudo: string): Promise<boolean | null> {
  const parsed = pseudoSchema.safeParse(pseudo);
  if (!parsed.success) return null;
  return authService.isPseudoAvailable(parsed.data);
}

export async function forgotPasswordAction(input: ForgotPasswordInput): Promise<ActionResult> {
  return validated(forgotPasswordSchema, input, async ({ email }) =>
    authService.sendPasswordReset(email, await confirmUrl("/reset-password"))
  );
}

// L'utilisateur est connecté par le lien reçu par email : il choisit son nouveau mot de passe.
export async function resetPasswordAction(input: ResetPasswordInput): Promise<ActionResult> {
  await requireUser();
  return validated(resetPasswordSchema, input, ({ password }) => authService.updatePassword(password));
}

// endpoint : cet appareil ne doit plus recevoir les notifications du compte qui se déconnecte.
export async function signOutAction(endpoint: string | null) {
  const appareil = endpointSchema.safeParse(endpoint);
  if (appareil.success) await notificationService.retirer(appareil.data).catch((e) => console.error(e));
  await authService.signOut();
  rafraichir();
  redirect("/signin");
}
