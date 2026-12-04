import type { PostgrestError } from "@supabase/supabase-js";

// Erreur "attendue" dont le message peut être affiché tel quel à l'utilisateur.
// field : nom du champ de formulaire concerné (le message s'affiche sous ce champ).
export class BusinessError extends Error {
  readonly field?: string;

  constructor(message: string, field?: string) {
    super(message);
    this.name = "BusinessError";
    this.field = field;
  }
}

// Codes d'erreur Postgres / PostgREST utiles.
export const DB_ERROR = {
  UNIQUE_VIOLATION: "23505",
  FOREIGN_KEY_VIOLATION: "23503",
  CHECK_VIOLATION: "23514",
  INSUFFICIENT_PRIVILEGE: "42501",
  RAISE_EXCEPTION: "P0001", // message levé par nos triggers SQL
  NO_ROW: "PGRST116", // .single() n'a trouvé aucune ligne
} as const;

// Transforme une erreur Supabase en BusinessError lisible, ou relance une vraie erreur.
// `messages` permet de personnaliser le message selon le code d'erreur.
export function throwIfDbError(
  error: PostgrestError | null,
  messages: Partial<Record<string, string>> = {}
): void {
  if (!error) return;

  const custom = messages[error.code];
  if (custom) throw new BusinessError(custom);

  switch (error.code) {
    case DB_ERROR.INSUFFICIENT_PRIVILEGE:
      throw new BusinessError("Tu n'as pas les droits pour faire ça.");
    case DB_ERROR.RAISE_EXCEPTION:
      throw new BusinessError(error.message);
    case DB_ERROR.NO_ROW:
      throw new BusinessError("Élément introuvable, ou tu n'as pas les droits.");
  }
  throw new Error(`Erreur base de données (${error.code}) : ${error.message}`);
}
