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

// Profil : changer de pseudo.
export const updatePseudoSchema = z.object({ pseudo: pseudoSchema });

// Profil : activer ou désactiver la catégorie Random.
export const optionRandomSchema = z.object({ actif: z.boolean() });

// Page de bienvenue (première visite) : pseudo et catégorie Random.
export const bienvenueSchema = z.object({ pseudo: pseudoSchema, random: z.boolean() });

// Profil : changer de mot de passe (l'ancien est vérifié avant).
export const changePasswordSchema = z
  .object({
    current: z.string().min(1, "Mot de passe actuel requis"),
    password: newPassword,
    confirmation: z.string().min(1, "Confirme le mot de passe"),
  })
  .refine((data) => data.password === data.confirmation, {
    message: "Les mots de passe ne correspondent pas",
    path: ["confirmation"],
  })
  .refine((data) => data.password !== data.current, {
    message: "Choisis un mot de passe différent de l'actuel",
    path: ["password"],
  });

export type SignInInput = z.input<typeof signInSchema>;
export type SignUpInput = z.input<typeof signUpSchema>;
export type BienvenueInput = z.input<typeof bienvenueSchema>;
export type ForgotPasswordInput = z.input<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.input<typeof resetPasswordSchema>;
export type UpdatePseudoInput = z.input<typeof updatePseudoSchema>;
export type ChangePasswordInput = z.input<typeof changePasswordSchema>;
