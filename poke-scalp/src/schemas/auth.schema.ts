import { z } from "zod";

export const signInSchema = z.object({
  email: z.email("Email invalide"),
  password: z.string().min(1, "Mot de passe requis"),
});

export const signUpSchema = z.object({
  pseudo: z
    .string()
    .trim()
    .min(3, "Pseudo : 3 caractères minimum")
    .max(30, "Pseudo : 30 caractères maximum")
    .regex(/^[a-zA-Z0-9_-]+$/, "Pseudo : lettres, chiffres, _ et - uniquement"),
  email: z.email("Email invalide"),
  password: z.string().min(8, "Mot de passe : 8 caractères minimum"),
});
