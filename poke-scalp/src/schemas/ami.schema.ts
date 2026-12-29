import { z } from "zod";

// benefice : depuis le début, seulement pour un ami. recue : cette personne m'a demandé ; envoyee : j'attends sa réponse.
export const utilisateursSchema = z.array(
  z.object({ id_user: z.string(), pseudo: z.string(), etat: z.enum(["ami", "recue", "envoyee", "aucun"]), benefice: z.number().nullable() })
);
export type Utilisateur = z.output<typeof utilisateursSchema>[number];

export const idUtilisateurSchema = z.uuid({ error: "Utilisateur introuvable" });

// Réponse de duel() : ce que deux amis voient l'un de l'autre.
const statsPeriodeSchema = z.object({
  benefice: z.number(),
  // null : rien de vendu qui ait coûté quelque chose.
  marge: z.number().nullable(),
  vendus: z.number(),
  meilleure: z.object({ nom: z.string(), gain: z.number() }).nullable(),
});
export type StatsPeriode = z.output<typeof statsPeriodeSchema>;

const joueurSchema = z.object({
  pseudo: z.string(),
  collection: z.number(),
  periodes: z.object({ mois: statsPeriodeSchema, annee: statsPeriodeSchema, tout: statsPeriodeSchema }),
});
export type Joueur = z.output<typeof joueurSchema>;

export const duelSchema = z.object({ moi: joueurSchema, ami: joueurSchema }).nullable();
export type Duel = NonNullable<z.output<typeof duelSchema>>;
