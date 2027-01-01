// PokeScalp — widget iPhone pour l'app Scriptable.
// Bénéfice des 12 derniers mois (tous flux) face à ce qui n'est pas vendu (ouvert + restant).
//
// 1. Lance ce script une fois dans Scriptable et colle le jeton créé dans PokeScalp > Guide débutant > Widget iPhone.
// 2. Ajoute un widget Scriptable, choisis ce script, et mets dans « Parameter » : total, scalp, collection ou random.
//    Le grand widget affiche les trois. L'écran verrouillé a ses propres formats (rectangle, rond, ligne du haut).
//    Pour passer de l'une à l'autre en glissant, empile trois petits widgets.

const APP = "https://poke-scalp.vercel.app";
const CLE_JETON = "pokescalp.widget.jeton";
const CLE_CACHE = "pokescalp.widget.cache";
const MINUTES = 30;

const FLUX = {
  tout: { titre: "Total", url: `${APP}/dashboard` },
  scalp: { titre: "Scalp", url: `${APP}/dashboard?flux=scalp` },
  collection: { titre: "Collection", url: `${APP}/dashboard?flux=collection` },
  random: { titre: "Random", url: `${APP}/dashboard?flux=random` },
};

// Couleurs de l'app : dégradé bleu nuit, or du logo, vert pour le bénéfice.
const FOND = new Color("#0b0f1e");
const FOND_HAUT = new Color("#1a2442");
const OR = new Color("#d4af37");
const BLANC = new Color("#ffffff");
// Écran d'accueil teinté : iOS efface les couleurs et ne garde que l'opacité.
// Les textes secondaires et le fond des jauges sont donc du blanc transparent, pas du gris.
const GRIS_TEXTE = new Color("#ffffff", 0.62);
const GRIS = new Color("#ffffff", 0.22);
const VERT = new Color("#4ade80");
const ROUGE = new Color("#d8604c");

class JetonRefuse extends Error {}

// ---------- Données ----------

function lire(cle) {
  return Keychain.contains(cle) ? Keychain.get(cle) : null;
}

function oublier(cle) {
  if (Keychain.contains(cle)) Keychain.remove(cle);
}

async function telecharger(jeton) {
  const requete = new Request(`${APP}/api/widget`);
  requete.headers = { Authorization: `Bearer ${jeton}` };
  requete.timeoutInterval = 15;
  const texte = await requete.loadString();
  const statut = requete.response.statusCode;
  if (statut === 401) throw new JetonRefuse();
  if (statut !== 200) throw new Error(`Réponse ${statut}`);
  const stats = JSON.parse(texte);
  Keychain.set(CLE_CACHE, JSON.stringify({ stats, date: Date.now() }));
  return { stats, date: Date.now(), ancien: false };
}

// Hors ligne ou serveur indisponible : derniers chiffres connus, avec leur date.
async function charger(jeton) {
  try {
    return await telecharger(jeton);
  } catch (e) {
    if (e instanceof JetonRefuse) {
      oublier(CLE_CACHE);
      throw e;
    }
    const cache = lire(CLE_CACHE);
    if (!cache) throw e;
    return { ...JSON.parse(cache), ancien: true };
  }
}

async function demanderJeton(message) {
  const alerte = new Alert();
  alerte.title = "Jeton PokeScalp";
  alerte.message = message;
  alerte.addSecureTextField("psw_...");
  alerte.addAction("Enregistrer");
  alerte.addCancelAction("Annuler");
  if ((await alerte.presentAlert()) === -1) return null;
  const jeton = alerte.textFieldValue(0).trim();
  if (!jeton) return null;
  oublier(CLE_CACHE);
  Keychain.set(CLE_JETON, jeton);
  return jeton;
}

// ---------- Calculs (mêmes règles que la jauge du dashboard) ----------

const euro = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const pourcent = new Intl.NumberFormat("fr-FR", { style: "percent", maximumFractionDigits: 0 });

function euroSigne(n) {
  return (n > 0 ? "+" : n < 0 ? "−" : "") + euro.format(Math.abs(n));
}

function calculer(stats, flux) {
  const nonVendu = stats.non_vendu[flux] ?? 0;
  const couvert = nonVendu > 0 ? Math.min(1, Math.max(0, stats.benefice) / nonVendu) : 0;
  const part = couvert > 0 && couvert < 0.01 ? "< 1 %" : pourcent.format(couvert);
  return { nonVendu, couvert, part };
}

function couleurBenefice(n) {
  return n > 0 ? VERT : n < 0 ? ROUGE : BLANC;
}

// ---------- Affichage ----------

function texte(parent, contenu, police, couleur) {
  const t = parent.addText(contenu);
  t.font = police;
  t.textColor = couleur;
  t.lineLimit = 1;
  t.minimumScaleFactor = 0.6;
  return t;
}

function jauge(parent, couvert, largeur, hauteur) {
  const dessin = new DrawContext();
  dessin.size = new Size(largeur, hauteur);
  dessin.opaque = false;
  dessin.respectScreenScale = true;
  const barre = (x, l, couleur) => {
    const trace = new Path();
    trace.addRoundedRect(new Rect(x, 0, l, hauteur), Math.min(hauteur, l) / 2, Math.min(hauteur, l) / 2);
    dessin.addPath(trace);
    dessin.setFillColor(couleur);
    dessin.fillPath();
  };
  const ecart = 2;
  const vert = couvert >= 1 ? largeur : couvert > 0 ? Math.min(largeur - ecart - 4, Math.max(4, couvert * largeur)) : 0;
  if (vert > 0) barre(0, vert, VERT);
  if (couvert < 1) barre(vert > 0 ? vert + ecart : 0, largeur - (vert > 0 ? vert + ecart : 0), GRIS);
  const image = parent.addImage(dessin.getImage());
  image.imageSize = new Size(largeur, hauteur);
}

// Logo du niveau (rang calculé par l'app), gardé sur l'iPhone pour le mode hors ligne. null : pas de logo.
// blanc : version pour l'écran verrouillé, où iOS efface les couleurs et assombrit les teintes foncées.
async function chargerLogo(rank, blanc) {
  if (!rank || !/^[a-z]+$/.test(rank)) return null;
  const nom = blanc ? `${rank}-blanc` : rank;
  const fichiers = FileManager.local();
  const chemin = fichiers.joinPath(fichiers.cacheDirectory(), `pokescalp-rank-${nom}.png`);
  try {
    if (fichiers.fileExists(chemin)) return fichiers.readImage(chemin);
    const requete = new Request(`${APP}/ranks/${nom}.png`);
    requete.timeoutInterval = 10;
    const image = await requete.loadImage();
    if (requete.response.statusCode !== 200) return null;
    fichiers.writeImage(chemin, image);
    return image;
  } catch (e) {
    return null;
  }
}

function ligne(parent) {
  const pile = parent.addStack();
  pile.layoutHorizontally();
  pile.centerAlignContent();
  return pile;
}

function dateCourte(ms, courte = false) {
  const format = new DateFormatter();
  format.locale = "fr_FR";
  const memeJour = new Date(ms).toDateString() === new Date().toDateString();
  format.dateFormat = !courte ? "d MMM HH:mm" : memeJour ? "HH:mm" : "d MMM";
  return format.string(new Date(ms));
}

// Nom de l'app comme sur le logo : « Poke » en blanc, « Scalp » en or.
function nomApp(parent) {
  const pile = ligne(parent);
  texte(pile, "Poke", Font.semiboldSystemFont(13), BLANC);
  texte(pile, "Scalp", Font.semiboldSystemFont(13), OR);
}

function entete(widget, donnees) {
  const pile = ligne(widget);
  nomApp(pile);
  pile.addSpacer();
  if (donnees.ancien) {
    texte(pile, dateCourte(donnees.date), Font.systemFont(10), GRIS_TEXTE);
  } else {
    texte(pile, String(donnees.stats.annee), Font.systemFont(12), GRIS_TEXTE);
  }
}

// Largeur utile : écran réel si connu, sinon la plus petite taille d'iPhone.
function largeurUtile(famille) {
  const ecran = Device.screenSize().width;
  const petit = ecran >= 430 ? 170 : ecran >= 402 ? 163 : ecran >= 390 ? 158 : ecran >= 375 ? 155 : 141;
  const large = ecran >= 430 ? 364 : ecran >= 402 ? 347 : ecran >= 390 ? 338 : ecran >= 375 ? 329 : 292;
  return (famille === "small" ? petit : large) - 32;
}

// Arc de cercle (0 = en haut, 1 = tour complet, sens horaire), bouts arrondis.
// Scriptable n'a pas d'arc : on le trace par petits segments.
function arc(dessin, cx, cy, rayon, epaisseur, debut, fin, couleur) {
  const point = (t) => new Point(cx + rayon * Math.sin(2 * Math.PI * t), cy - rayon * Math.cos(2 * Math.PI * t));
  const pas = Math.max(2, Math.ceil((fin - debut) * 180));
  const bord = (r) => (t) => new Point(cx + r * Math.sin(2 * Math.PI * t), cy - r * Math.cos(2 * Math.PI * t));
  // Une seule forme remplie (contour extérieur, bout, contour intérieur, bout) : pas de surépaisseur
  // visible là où deux formes transparentes se superposeraient.
  const points = [];
  const ext = bord(rayon + epaisseur / 2);
  const int = bord(rayon - epaisseur / 2);
  const bout = (t, sens) => {
    const c = point(t);
    const angle = 2 * Math.PI * t;
    for (let i = 1; i < 12; i++) {
      const a = (Math.PI * i) / 12;
      const radial = (Math.cos(a) * epaisseur * sens) / 2;
      const tangent = (Math.sin(a) * epaisseur * sens) / 2;
      points.push(
        new Point(
          c.x + radial * Math.sin(angle) + tangent * Math.cos(angle),
          c.y - radial * Math.cos(angle) + tangent * Math.sin(angle)
        )
      );
    }
  };
  for (let i = 0; i <= pas; i++) points.push(ext(debut + ((fin - debut) * i) / pas));
  bout(fin, 1);
  for (let i = pas; i >= 0; i--) points.push(int(debut + ((fin - debut) * i) / pas));
  bout(debut, -1);
  const trace = new Path();
  trace.move(points[0]);
  points.slice(1).forEach((p) => trace.addLine(p));
  trace.closeSubpath();
  dessin.addPath(trace);
  dessin.setFillColor(couleur);
  dessin.fillPath();
}

function toile(largeur, hauteur) {
  const dessin = new DrawContext();
  dessin.size = new Size(largeur, hauteur);
  dessin.opaque = false;
  dessin.respectScreenScale = true;
  return dessin;
}

function poser(parent, dessin, largeur, hauteur) {
  parent.addImage(dessin.getImage()).imageSize = new Size(largeur, hauteur);
}

function ecrireAuCentre(dessin, contenu, y, largeur, taille, couleur) {
  dessin.setFont(Font.boldRoundedSystemFont(taille));
  dessin.setTextColor(couleur);
  dessin.setTextAlignedCenter();
  dessin.drawTextInRect(contenu, new Rect(0, y - taille * 0.6, largeur, taille * 1.3));
}

// Anneau du non vendu, avec la part couverte par le bénéfice au centre.
function anneau(parent, couvert, part, taille, epaisseur, police) {
  const dessin = dessinAnneau(couvert, taille, epaisseur);
  ecrireAuCentre(dessin, part, taille / 2, taille, part.length > 4 ? police * 0.82 : police, BLANC);
  poser(parent, dessin, taille, taille);
}

function dessinAnneau(couvert, taille, epaisseur) {
  const dessin = toile(taille, taille);
  const c = taille / 2;
  const rayon = c - epaisseur / 2;
  dessin.setStrokeColor(GRIS);
  dessin.setLineWidth(epaisseur);
  dessin.strokeEllipse(new Rect(epaisseur / 2, epaisseur / 2, rayon * 2, rayon * 2));
  if (couvert >= 1) {
    dessin.setStrokeColor(VERT);
    dessin.strokeEllipse(new Rect(epaisseur / 2, epaisseur / 2, rayon * 2, rayon * 2));
  } else if (couvert > 0) arc(dessin, c, c, rayon, epaisseur, 0, Math.max(0.01, couvert), VERT);
  return dessin;
}

const euroRond = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

function euroRondSigne(n) {
  return (n > 0 ? "+" : n < 0 ? "−" : "") + euroRond.format(Math.abs(n));
}

// En haut à gauche : le nom de l'app, et la vue juste en dessous.
function nomEtVue(parent, vue) {
  nomApp(parent);
  texte(parent, vue, Font.mediumSystemFont(12), GRIS_TEXTE);
}

// Largeur approximative de la part écrite en gras arrondi : le logo prend la place qui reste à sa droite.
function largeurPart(part, police) {
  const relative = { "%": 0.8, "<": 0.6 };
  return [...part].reduce((total, c) => total + (/\d/.test(c) ? 0.61 : relative[c] ?? 0.22), 0) * police;
}

// Petit widget : la part en très grand, une jauge épaisse, les montants arrondis aux deux bouts,
// et le logo du niveau à droite de la part.
function afficherPetit(widget, titre, donnees, { nonVendu, couvert, part }, logo) {
  const { benefice } = donnees.stats;
  const largeur = largeurUtile("small");
  const police = largeur >= 126 ? 40 : largeur >= 120 ? 36 : 30;
  const place = Math.floor(largeur - largeurPart(part, police) - 5);
  const colonne = (parent) => {
    nomEtVue(parent, titre);
    parent.addSpacer();
    texte(parent, part, Font.boldRoundedSystemFont(police), BLANC);
    parent.addSpacer();
  };
  if (!logo) colonne(widget);
  else {
    // Hauteur au-dessus de la jauge (widget carré) : les textes restent où ils sont sans logo.
    const hauteur = largeur - 37;
    const haut = widget.addStack();
    haut.layoutHorizontally();
    haut.size = new Size(largeur, hauteur);
    const gauche = haut.addStack();
    gauche.layoutVertically();
    // Part trop longue (« 100 % ») : le logo passe en haut à droite, à côté du nom.
    if (place < 32) {
      gauche.size = new Size(largeur, hauteur);
      const titres = ligne(gauche);
      const noms = titres.addStack();
      noms.layoutVertically();
      nomEtVue(noms, titre);
      titres.addSpacer();
      titres.addImage(logo).imageSize = new Size(36, 36);
      gauche.addSpacer();
      texte(gauche, part, Font.boldRoundedSystemFont(police), BLANC);
      gauche.addSpacer();
    } else {
      colonne(gauche);
      haut.addSpacer();
      const taille = Math.min(66, place);
      const droite = haut.addStack();
      droite.layoutVertically();
      // Grand logo : centré. Petit : en haut, dans le coin.
      if (taille >= 50) droite.addSpacer();
      droite.addImage(logo).imageSize = new Size(taille, taille);
      droite.addSpacer();
    }
  }
  jauge(widget, couvert, largeur, 12);
  widget.addSpacer(7);
  const bas = ligne(widget);
  texte(bas, euroRondSigne(benefice), Font.boldRoundedSystemFont(14), couleurBenefice(benefice));
  bas.addSpacer();
  texte(bas, euroRond.format(nonVendu), Font.mediumSystemFont(14), GRIS_TEXTE);
}

// Écran verrouillé, rectangle (environ 160 × 72, sans marge) : le logo du niveau, puis la part, la jauge et les montants.
function afficherVerrouRectangle(widget, titre, donnees, { nonVendu, couvert, part }, logo) {
  const ecran = Device.screenSize().width;
  const largeur = ecran >= 428 ? 170 : ecran >= 390 ? 158 : ecran >= 375 ? 155 : 146;
  const tailleLogo = 56;
  const place = logo ? largeur - tailleLogo - 8 : largeur;
  widget.addSpacer();
  const rangee = ligne(widget);
  if (logo) {
    rangee.addImage(logo).imageSize = new Size(tailleLogo, tailleLogo);
    rangee.addSpacer(8);
  }
  const colonne = rangee.addStack();
  colonne.layoutVertically();
  texte(colonne, titre, Font.mediumSystemFont(11), GRIS_TEXTE);
  texte(colonne, part, Font.boldRoundedSystemFont(20), BLANC);
  colonne.addSpacer(2);
  jauge(colonne, couvert, place, 6);
  colonne.addSpacer(2);
  const montants = [euroRondSigne(donnees.stats.benefice), euroRond.format(nonVendu)];
  // Gros montants : police réduite pour que les deux tiennent côte à côte.
  const police = Math.min(12, place / (montants.join("").length * 0.6));
  const bas = ligne(colonne);
  bas.size = new Size(place, 15);
  texte(bas, montants[0], Font.boldRoundedSystemFont(police), BLANC);
  bas.addSpacer();
  texte(bas, montants[1], Font.mediumSystemFont(police), GRIS_TEXTE);
  widget.addSpacer();
}

// Écran verrouillé, rond : l'anneau, avec le logo du niveau au centre (la part si pas de logo).
function afficherVerrouRond(widget, { couvert, part }, logo) {
  const taille = 58;
  widget.addSpacer();
  const rangee = ligne(widget);
  rangee.addSpacer();
  if (!logo) anneau(rangee, couvert, part, taille, 6, 16);
  else {
    const rond = ligne(rangee);
    rond.size = new Size(taille, taille);
    rond.backgroundImage = dessinAnneau(couvert, taille, 5).getImage();
    rond.addSpacer();
    rond.addImage(logo).imageSize = new Size(38, 38);
    rond.addSpacer();
  }
  rangee.addSpacer();
  widget.addSpacer();
}

// Moyen widget : la part dans un anneau, les deux montants exacts à côté.
function afficherMoyen(widget, titre, donnees, calculs) {
  const { benefice } = donnees.stats;
  const hauteur = largeurUtile("small"); // un widget moyen est aussi haut qu'un petit, qui est carré
  const serre = hauteur < 126;
  widget.addSpacer();
  const rangee = ligne(widget);
  anneau(rangee, calculs.couvert, calculs.part, Math.min(116, hauteur), 13, 28);
  rangee.addSpacer(20);
  const droite = rangee.addStack();
  droite.layoutVertically();
  nomEtVue(droite, titre);
  droite.addSpacer(5);
  texte(droite, euroSigne(benefice), Font.boldRoundedSystemFont(serre ? 22 : 25), couleurBenefice(benefice));
  texte(droite, "bénéfice total", Font.systemFont(11), GRIS_TEXTE);
  droite.addSpacer(4);
  texte(droite, euro.format(calculs.nonVendu), Font.semiboldRoundedSystemFont(serre ? 15 : 17), BLANC);
  texte(droite, "non vendu", Font.systemFont(11), GRIS_TEXTE);
  rangee.addSpacer();
  widget.addSpacer();
}

function afficherFlux(widget, donnees, flux, famille, logo) {
  const calculs = calculer(donnees.stats, flux);
  // Chiffres anciens (hors ligne) : leur heure (ou leur jour) suit le titre.
  const titre = donnees.ancien ? `${FLUX[flux].titre} · ${dateCourte(donnees.date, true)}` : FLUX[flux].titre;
  widget.url = FLUX[flux].url;
  if (famille === "accessoryRectangular") afficherVerrouRectangle(widget, titre, donnees, calculs, logo);
  else if (famille === "accessoryCircular") afficherVerrouRond(widget, calculs, logo);
  else if (famille === "accessoryInline") widget.addText(`${FLUX[flux].titre} ${calculs.part} · ${euroRondSigne(donnees.stats.benefice)}`);
  else if (famille === "medium") afficherMoyen(widget, titre, donnees, calculs);
  else afficherPetit(widget, titre, donnees, calculs, logo);
}

function afficherTout(widget, donnees) {
  const { benefice } = donnees.stats;
  const largeur = largeurUtile("large");
  widget.url = FLUX.tout.url;
  entete(widget, donnees);
  texte(widget, "Bénéfice total", Font.systemFont(12), GRIS_TEXTE);
  widget.addSpacer(2);
  texte(widget, euroSigne(benefice), Font.boldSystemFont(32), couleurBenefice(benefice));
  for (const flux of Object.keys(FLUX)) {
    const { nonVendu, couvert, part } = calculer(donnees.stats, flux);
    widget.addSpacer();
    const titre = ligne(widget);
    titre.url = FLUX[flux].url;
    texte(titre, FLUX[flux].titre, Font.semiboldSystemFont(15), BLANC);
    titre.addSpacer();
    texte(titre, part, Font.semiboldSystemFont(15), couvert > 0 ? VERT : GRIS_TEXTE);
    widget.addSpacer(5);
    jauge(widget, couvert, largeur, 10);
    widget.addSpacer(5);
    texte(widget, `Non vendu ${euro.format(nonVendu)}`, Font.systemFont(12), GRIS_TEXTE);
  }
}

function afficherMessage(widget, message, verrou) {
  if (verrou) {
    texte(widget, message, Font.systemFont(12), BLANC).lineLimit = 4;
    return;
  }
  nomApp(widget);
  widget.addSpacer();
  const t = texte(widget, message, Font.systemFont(13), GRIS_TEXTE);
  t.lineLimit = 4;
}

function fluxDemande(parametre) {
  const p = String(parametre ?? "").trim().toLowerCase();
  return p.startsWith("scalp") ? "scalp" : p.startsWith("collection") ? "collection" : p.startsWith("random") ? "random" : "tout";
}

function surEcranVerrouille(famille) {
  return String(famille).startsWith("accessory");
}

function creerWidget(donnees, message, famille, flux, logo) {
  const widget = new ListWidget();
  widget.backgroundColor = FOND;
  // Écran verrouillé : la place est minuscule et iOS ajoute déjà son espace autour.
  const verrou = surEcranVerrouille(famille);
  if (!verrou) {
    const degrade = new LinearGradient();
    degrade.colors = [FOND_HAUT, FOND];
    degrade.locations = [0, 1];
    widget.backgroundGradient = degrade;
  }
  const marge = verrou ? 0 : 16;
  widget.setPadding(marge, marge, marge, marge);
  widget.refreshAfterDate = new Date(Date.now() + MINUTES * 60 * 1000);
  if (!donnees) afficherMessage(widget, message, verrou);
  else if (famille === "large" || famille === "extraLarge") afficherTout(widget, donnees);
  else afficherFlux(widget, donnees, flux, famille, logo);
  return widget;
}

// ---------- Lancement ----------

let jeton = lire(CLE_JETON);
let donnees = null;
let message = "Ouvre ce script dans Scriptable pour coller ton jeton.";

if (!jeton && config.runsInApp) jeton = await demanderJeton("Colle le jeton créé dans PokeScalp > Guide débutant > Widget iPhone.");
if (jeton) {
  try {
    donnees = await charger(jeton);
  } catch (e) {
    message = "Chiffres indisponibles pour le moment.";
    if (e instanceof JetonRefuse) {
      message = "Jeton refusé. Ouvre ce script dans Scriptable pour en coller un nouveau.";
      const nouveau = config.runsInApp ? await demanderJeton("Jeton refusé. Colle un nouveau jeton.") : null;
      if (nouveau) {
        try {
          donnees = await charger(nouveau);
        } catch (e2) {
          if (!(e2 instanceof JetonRefuse)) message = "Chiffres indisponibles pour le moment.";
        }
      }
    }
  }
}

const famille = config.runsInWidget ? config.widgetFamily : "large";
const logo = donnees && (famille === "small" || surEcranVerrouille(famille)) ? await chargerLogo(donnees.stats.rank, surEcranVerrouille(famille)) : null;
const widget = creerWidget(donnees, message, famille, fluxDemande(args.widgetParameter), logo);
if (config.runsInWidget) Script.setWidget(widget);
else await widget.presentLarge();
Script.complete();
