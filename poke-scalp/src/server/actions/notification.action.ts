"use server";

import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import { activationSchema, endpointSchema } from "@/schemas/notification.schema";
import { notificationService } from "../services/notification.service";
import { requireUser } from "../services/user.service";
import { validated } from "./validated";

export async function clePubliqueAction(): Promise<ActionResult<string>> {
  await requireUser();
  return validated(z.undefined(), undefined, () => notificationService.clePublique());
}

export async function activerNotificationsAction(input: unknown): Promise<ActionResult> {
  await requireUser();
  return validated(activationSchema, input, ({ appareil, accueil }) => notificationService.activer(appareil, accueil));
}

export async function couperNotificationsAction(input: unknown): Promise<ActionResult> {
  await requireUser();
  return validated(endpointSchema, input, (endpoint) => notificationService.retirer(endpoint));
}
