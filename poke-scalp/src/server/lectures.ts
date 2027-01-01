import "server-only";
import { cacheLife } from "next/cache";
import { bilanDepuisLeDebut } from "@/lib/dashboard";
import { SOURCE_BOOSTER } from "@/lib/labels";
import { aujourdhuiParis } from "@/lib/stats";
import type { ListeFiltres } from "@/schemas/operation.schema";
import { abonnementService } from "./services/abonnement.service";
import { amiService } from "./services/ami.service";
import { catalogueService } from "./services/catalogue.service";
import { coteService } from "./services/cote.service";
import { dashboardService } from "./services/dashboard.service";
import { operationService } from "./services/operation.service";
import { photoService } from "./services/photo.service";
import { userService } from "./services/user.service";
import { widgetService } from "./services/widget.service";

// Lectures des pages. "use cache: private" : le résultat n'est jamais gardé sur le serveur, seulement dans la mémoire
// du navigateur de l'utilisateur (5 minutes au plus, voir cacheLife dans next.config.ts). Next.js peut ainsi préparer
// les pages avant le clic. Toute action qui écrit vide ce cache (rafraichir()), donc un changement se voit tout de suite.
// À n'utiliser que pour afficher une page, après requireUser() : les actions lisent la base directement.

export async function lireProfil(idUser: string) {
  "use cache: private";
  cacheLife("session");
  return userService.getProfil(idUser);
}

// Au moins une opération Random : l'option ne peut plus être désactivée.
export async function lireADuRandom() {
  "use cache: private";
  cacheLife("session");
  return operationService.aDuRandom();
}

export async function lireBilan() {
  "use cache: private";
  cacheLife("session");
  return bilanDepuisLeDebut(await dashboardService.lignes(), aujourdhuiParis());
}

// Courbe de la valeur de la collection (accueil).
export async function lireValeurCollection() {
  "use cache: private";
  cacheLife("session");
  return coteService.valeurCollection();
}

export async function lireDashboard() {
  "use cache: private";
  cacheLife("session");
  const [lignes, abonnements] = await Promise.all([dashboardService.lignes(), abonnementService.liste()]);
  return { lignes, abonnements, aujourdhui: aujourdhuiParis() };
}

export async function lireAbonnements() {
  "use cache: private";
  cacheLife("session");
  return { abonnements: await abonnementService.liste(), aujourdhui: aujourdhuiParis() };
}

export async function lireStock(idSerie?: string) {
  "use cache: private";
  cacheLife("session");
  return operationService.stock(idSerie);
}

// Ce qu'il manque aux articles du stock pour chercher leur prix. À ne pas attendre : la page s'affiche avant.
export async function lireInfosManquantes(idSerie?: string) {
  "use cache: private";
  cacheLife("session");
  return operationService.infosManquantes(await lireStock(idSerie));
}

export async function lireHistorique(filtres: ListeFiltres) {
  "use cache: private";
  cacheLife("session");
  return operationService.historique(filtres);
}

export async function lireOperationsDeSerie(idSerie: string, page: number) {
  "use cache: private";
  cacheLife("session");
  return operationService.liste({ flux: "tout", type: "tout", q: "", page }, { idSerie });
}

export async function lireOperation(id: string) {
  "use cache: private";
  cacheLife("session");
  return operationService.detail(id);
}

export async function lireCatalogue() {
  "use cache: private";
  cacheLife("session");
  return catalogueService.getCatalogue();
}

// Sources proposées pour une vente (« Booster ouvert » ne concerne que les achats).
export async function lireSourcesVente() {
  "use cache: private";
  cacheLife("session");
  const { sources } = await catalogueService.getCatalogue();
  return sources.filter((s) => s.libelle !== SOURCE_BOOSTER).map((s) => ({ value: s.id_source, label: s.libelle }));
}

// Blocs, extensions, et nombre d'articles en stock de chacune.
export async function lireBlocs() {
  "use cache: private";
  cacheLife("session");
  const [{ blocs, series }, stock] = await Promise.all([catalogueService.getBlocsEtSeries(), operationService.stockParSerie()]);
  return { blocs, series, stock };
}

export async function lireSerie(id: string) {
  "use cache: private";
  cacheLife("session");
  return catalogueService.getSerie(id);
}

export async function lireCartesDeSerie(id: string) {
  "use cache: private";
  cacheLife("session");
  return photoService.catalogue(id, "carte");
}

export async function lireWidgetActif() {
  "use cache: private";
  cacheLife("session");
  return widgetService.estActif();
}

// Tous les autres utilisateurs, amis ou non.
export async function lireAmis() {
  "use cache: private";
  cacheLife("session");
  return amiService.liste();
}

// Mes statistiques et celles d'un ami.
export async function lireDuel(idAmi: string) {
  "use cache: private";
  cacheLife("session");
  return amiService.duel(idAmi);
}
