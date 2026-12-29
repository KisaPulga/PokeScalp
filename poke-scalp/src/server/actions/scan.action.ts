"use server";

import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import { type CartePrix, PHOTO_SCAN, type ReponseScan } from "@/lib/scan";
import { photoScanSchema } from "@/schemas/scan.schema";
import { scanService } from "../services/scan.service";
import { requireUser } from "../services/user.service";
import { validated } from "./validated";

export async function scansRestantsAction(): Promise<ActionResult<number>> {
  await requireUser();
  return validated(z.undefined(), undefined, () => scanService.restants());
}

export async function scannerCarteAction(donnees: FormData): Promise<ActionResult<ReponseScan>> {
  await requireUser();
  return validated(photoScanSchema, donnees.get(PHOTO_SCAN), (photo) => scanService.analyser(photo));
}

export async function scannerPrixAction(donnees: FormData): Promise<ActionResult<ReponseScan<CartePrix>>> {
  await requireUser();
  return validated(photoScanSchema, donnees.get(PHOTO_SCAN), (photo) => scanService.analyserPrix(photo));
}
