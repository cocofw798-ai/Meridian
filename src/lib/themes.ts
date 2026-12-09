/** Visual styles people can try. The first is the default. */
export const THEMES = [
  { id: "editorial", name: "Editorial", note: "Warm paper, serif titles, moss green", swatches: ["#f6f3ee", "#171614", "#4a6b37", "#e3a634"] },
  { id: "midnight", name: "Midnight", note: "Dark, violet glow, modern", swatches: ["#0b0d12", "#171b29", "#7c6cf2", "#e879c6"] },
  { id: "ocean", name: "Ocean", note: "Crisp white, deep navy, moving gradient", swatches: ["#f5f8fc", "#0b1f3a", "#3b5bdb", "#0ca5a0"] },
  { id: "espresso", name: "Espresso", note: "Dark roast, crema type, a neon cyber edge", swatches: ["#15100c", "#f1e4d1", "#c8f03c", "#5ad7e0"] },
  { id: "mono", name: "Mono", note: "Black and white, sharp, signal orange", swatches: ["#fafafa", "#0a0a0a", "#ff5a1f", "#8a8a8a"] },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];

export const THEME_STORAGE_KEY = "meridian-theme";

/**
 * Runs before the page paints, so the chosen style shows without a flash.
 * `?theme=midnight` in any address also picks (and remembers) a style.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{var k=${JSON.stringify(THEME_STORAGE_KEY)},ok=${JSON.stringify(THEMES.map((t) => t.id))};var q=new URLSearchParams(location.search).get("theme");if(q&&ok.indexOf(q)>=0)localStorage.setItem(k,q);var t=localStorage.getItem(k);if(t&&t!=="editorial"&&ok.indexOf(t)>=0)document.documentElement.dataset.theme=t;var d=document.documentElement;if(/^\\/(q|i|f|dev\\/(og|quote))\\//.test(location.pathname+"/")||sessionStorage.getItem("meridian-intro"))d.dataset.intro="off";else sessionStorage.setItem("meridian-intro","1");}catch(e){document.documentElement.dataset.intro="off";}})();`;
