import { z } from "zod";

// recue : cette personne m'a demandé ; envoyee : j'attends sa réponse.
export const utilisateursSchema = z.array(
  z.object({ id_user: z.string(), pseudo: z.string(), etat: z.enum(["ami", "recue", "envoyee", "aucun"]) })
);
export type Utilisateur = z.output<typeof utilisateursSchema>[number];

export const idUtilisateurSchema = z.uuid({ error: "Utilisateur introuvable" });
