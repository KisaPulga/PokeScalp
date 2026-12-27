import { ValeurCollection } from "@/components/valeur-collection";
import { lireValeurCollection } from "@/server/lectures";
import { requireUser } from "@/server/services/user.service";

// Courbe de la valeur de la collection (accueil et dashboard). Rien tant que la collection est vide.
export async function CarteCollection() {
  await requireUser();
  const points = await lireValeurCollection();
  return points.length > 0 ? <ValeurCollection points={points} /> : null;
}
