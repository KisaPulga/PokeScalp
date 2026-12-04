import { z } from "zod";

// Schémas partagés : utilisés par les formulaires (navigateur) ET les server actions.

const email = z.string().trim().toLowerCase().pipe(z.email("Email invalide"));

const newPassword = z
  .string()
  .min(8, "8 caractères minimum")
  .max(72, "72 caractères maximum");

// Même règle que la contrainte SQL sur profil.pseudo.
export const pseudoSchema = z
  .string()
  .trim()
  .min(3, "3 caractères minimum")
  .max(30, "30 caractères maximum")
  .regex(/^[A-Za-z0-9_-]+$/, "Lettres, chiffres, _ et - uniquement");

export const signInSchema = z.object({
  email,
  password: z.string().min(1, "Mot de passe requis"),
});

export const signUpSchema = z.object({
  pseudo: pseudoSchema,
  email,
  password: newPassword,
});

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({
    password: newPassword,
    confirmation: z.string().min(1, "Confirme le mot de passe"),
  })
  .refine((data) => data.password === data.confirmation, {
    message: "Les mots de passe ne correspondent pas",
    path: ["confirmation"],
  });

export type SignInInput = z.input<typeof signInSchema>;
export type SignUpInput = z.input<typeof signUpSchema>;
export type ForgotPasswordInput = z.input<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.input<typeof resetPasswordSchema>;
