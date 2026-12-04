"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { authService } from "../services/auth.service";
import { signInSchema, signUpSchema } from "@/schemas/auth.schema";
import { BusinessError } from "../error";

export type ActionState = { error?: string; message?: string } | null;

export async function signInAction(_prevState: ActionState, formData: FormData): Promise<ActionState> {
  // 1. Valider le schéma
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  // 2. Appel au service
  try {
    await authService.signIn(parsed.data.email, parsed.data.password);
  } catch (e) {
    if (e instanceof BusinessError) return { error: e.message };
    throw e; // vraie erreur : on ne fait pas comme si ça avait marché
  }

  // 3. Rediriger
  revalidatePath("/", "layout");
  redirect("/main");
}

export async function signUpAction(_prevState: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = signUpSchema.safeParse({
    pseudo: formData.get("pseudo"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  try {
    // Le lien du mail de confirmation renverra vers /auth/confirm sur ce même site.
    const origin = (await headers()).get("origin");
    const emailRedirectTo = origin ? `${origin}/auth/confirm?next=/main` : undefined;
    await authService.signUp(parsed.data.email, parsed.data.password, parsed.data.pseudo, emailRedirectTo);
  } catch (e) {
    if (e instanceof BusinessError) return { error: e.message };
    throw e;
  }

  // Confirmation par email activée : l'utilisateur n'est pas encore connecté.
  return { message: "Vérifie ta boîte mail pour confirmer ton compte." };
}

export async function signOutAction() {
  await authService.signOut();
  revalidatePath("/", "layout");
  redirect("/signin");
}
