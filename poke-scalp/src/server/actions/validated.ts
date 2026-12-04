import "server-only";
import type { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import { BusinessError } from "../error";

// Valide `input` avec le schéma zod, puis exécute `fn` avec les données propres.
// - données invalides  -> { ok: false, fieldErrors } (un message par champ)
// - BusinessError      -> { ok: false, error } (message affichable)
// - autre erreur       -> relancée (vraie panne, ou redirect() de Next.js)
export async function validated<S extends z.ZodType, R>(
  schema: S,
  input: unknown,
  fn: (data: z.output<S>) => Promise<R>
): Promise<ActionResult<R>> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".");
      if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Données invalides", fieldErrors };
  }

  try {
    return { ok: true, data: await fn(parsed.data) };
  } catch (e) {
    if (e instanceof BusinessError) {
      return { ok: false, error: e.message, fieldErrors: e.field ? { [e.field]: e.message } : undefined };
    }
    throw e;
  }
}
