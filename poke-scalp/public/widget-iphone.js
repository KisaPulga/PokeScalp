// PokeScalp — widget iPhone pour l'app Scriptable.
// Bénéfice de l'année (tous flux) face à ce qui n'est pas vendu (ouvert + restant).
//
// 1. Lance ce script une fois dans Scriptable et colle le jeton créé dans PokeScalp > Profil.
// 2. Ajoute un widget Scriptable, choisis ce script, et mets dans « Parameter » : total, scalp ou collection.
//    Le grand widget affiche les trois.

const APP = "https://poke-scalp.vercel.app";
const CLE_JETON = "pokescalp.widget.jeton";
const CLE_CACHE = "pokescalp.widget.cache";
const MINUTES = 30;

const FLUX = {
  tout: { titre: "Total", url: `${APP}/dashboard` },
  scalp: { titre: "Scalp", url: `${APP}/dashboard?flux=scalp` },
  collection: { titre: "Collection", url: `${APP}/dashboard?flux=collection` },
};

const FOND = new Color("#14151d");
const BLANC = new Color("#f5f5f8");
const GRIS_TEXTE = new Color("#9a9cab");
const GRIS = new Color("#9a9cab");
const VERT = new Color("#2db673");
const ROUGE = new Color("#f0524f");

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
  const nonVendu = stats.non_vendu[flux];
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

function ligne(parent) {
  const pile = parent.addStack();
  pile.layoutHorizontally();
  pile.centerAlignContent();
  return pile;
}

function entete(widget, titre, donnees) {
  const pile = ligne(widget);
  texte(pile, titre, Font.semiboldSystemFont(13), BLANC);
  pile.addSpacer();
  if (donnees.ancien) {
    const format = new DateFormatter();
    format.locale = "fr_FR";
    format.dateFormat = "d MMM HH:mm";
    texte(pile, format.string(new Date(donnees.date)), Font.systemFont(10), GRIS_TEXTE);
  } else {
    texte(pile, String(donnees.stats.annee), Font.systemFont(12), GRIS_TEXTE);
  }
}

// Largeur utile : écran réel si connu, sinon la plus petite taille d'iPhone.
function largeurUtile(famille) {
  const ecran = Device.screenSize().width;
  const petit = ecran >= 430 ? 170 : ecran >= 390 ? 158 : ecran >= 375 ? 155 : 141;
  const large = ecran >= 430 ? 364 : ecran >= 390 ? 338 : ecran >= 375 ? 329 : 292;
  return (famille === "small" ? petit : large) - 32;
}

function afficherFlux(widget, donnees, flux, famille) {
  const { benefice } = donnees.stats;
  const { nonVendu, couvert, part } = calculer(donnees.stats, flux);
  const largeur = largeurUtile(famille);
  widget.url = FLUX[flux].url;
  entete(widget, FLUX[flux].titre, donnees);
  widget.addSpacer();

  if (famille === "small") {
    texte(widget, "Bénéfice total", Font.systemFont(11), GRIS_TEXTE);
    texte(widget, euroSigne(benefice), Font.boldSystemFont(22), couleurBenefice(benefice));
    widget.addSpacer(6);
    jauge(widget, couvert, largeur, 8);
    widget.addSpacer(6);
    texte(widget, nonVendu > 0 ? `Non vendu · ${part}` : "Non vendu", Font.systemFont(11), GRIS_TEXTE);
    texte(widget, euro.format(nonVendu), Font.semiboldSystemFont(15), BLANC);
    return;
  }

  const chiffres = ligne(widget);
  const gauche = chiffres.addStack();
  gauche.layoutVertically();
  texte(gauche, "Bénéfice total", Font.systemFont(12), GRIS_TEXTE);
  texte(gauche, euroSigne(benefice), Font.boldSystemFont(24), couleurBenefice(benefice));
  chiffres.addSpacer();
  const droite = chiffres.addStack();
  droite.layoutVertically();
  texte(droite, "Non vendu", Font.systemFont(12), GRIS_TEXTE);
  texte(droite, euro.format(nonVendu), Font.boldSystemFont(24), BLANC);
  widget.addSpacer(10);
  jauge(widget, couvert, largeur, 10);
  widget.addSpacer(8);
  texte(widget, nonVendu > 0 ? `${part} couvert par le bénéfice` : "Rien en attente de vente", Font.systemFont(12), GRIS_TEXTE);
}

function afficherTout(widget, donnees) {
  const { benefice } = donnees.stats;
  const largeur = largeurUtile("large");
  widget.url = FLUX.tout.url;
  entete(widget, "Bénéfice total", donnees);
  widget.addSpacer(4);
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

function afficherMessage(widget, message) {
  texte(widget, "PokeScalp", Font.semiboldSystemFont(13), BLANC);
  widget.addSpacer();
  const t = texte(widget, message, Font.systemFont(13), GRIS_TEXTE);
  t.lineLimit = 4;
}

function fluxDemande(parametre) {
  const p = String(parametre ?? "").trim().toLowerCase();
  return p === "scalp" || p === "collection" ? p : "tout";
}

function creerWidget(donnees, message, famille, flux) {
  const widget = new ListWidget();
  widget.backgroundColor = FOND;
  widget.setPadding(16, 16, 16, 16);
  widget.refreshAfterDate = new Date(Date.now() + MINUTES * 60 * 1000);
  if (!donnees) afficherMessage(widget, message);
  else if (famille === "large" || famille === "extraLarge") afficherTout(widget, donnees);
  else afficherFlux(widget, donnees, flux, famille);
  return widget;
}

// ---------- Lancement ----------

let jeton = lire(CLE_JETON);
let donnees = null;
let message = "Ouvre ce script dans Scriptable pour coller ton jeton.";

if (!jeton && config.runsInApp) jeton = await demanderJeton("Colle le jeton créé dans PokeScalp > Profil.");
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
const widget = creerWidget(donnees, message, famille, fluxDemande(args.widgetParameter));
if (config.runsInWidget) Script.setWidget(widget);
else await widget.presentLarge();
Script.complete();
