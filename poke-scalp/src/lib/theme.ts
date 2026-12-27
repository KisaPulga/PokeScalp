// Couleur du fond de l'app, choisie dans Profil. Les surfaces de chaque thème sont dans globals.css ([data-theme]).
// Ajouter un thème : une ligne ici, un bloc là-bas (le fond doit être le même aux deux endroits).
export const THEMES = [
  { value: "bleu", label: "Bleu", fond: "#0b0f1e" },
  { value: "petrole", label: "Pétrole", fond: "#0a1418" },
  { value: "violet", label: "Violet", fond: "#100d1c" },
] as const;
export type Theme = (typeof THEMES)[number]["value"];
export const THEME_DEFAUT: Theme = "bleu";

// Gardé sur l'appareil (navigateur).
export const CLE_THEME = "pokescalp:theme";

export function estTheme(valeur: unknown): valeur is Theme {
  return THEMES.some((t) => t.value === valeur);
}

// Exécuté dans <head>, avant le premier affichage : la page s'ouvre directement dans la bonne couleur.
// Il crée aussi la couleur de la barre du navigateur (theme-color), qui suit le fond.
export const SCRIPT_THEME = `(function(){var f=${JSON.stringify(Object.fromEntries(THEMES.map((t) => [t.value, t.fond])))},t;try{t=localStorage.getItem(${JSON.stringify(CLE_THEME)})}catch(e){}if(!Object.hasOwn(f,t))t=${JSON.stringify(THEME_DEFAUT)};document.documentElement.dataset.theme=t;var m=document.createElement("meta");m.name="theme-color";m.content=f[t];document.head.appendChild(m)})()`;
