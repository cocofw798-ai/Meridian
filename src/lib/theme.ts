export type ThemeChoice = "light" | "dark" | "system";

export const THEME_KEY = "meridian-theme";

/**
 * Runs before the page paints, so a dark page never flashes white. Light is
 * the default; "system" follows the phone and keeps following it.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{var d=document.documentElement,m=matchMedia("(prefers-color-scheme: dark)");function a(){var t=localStorage.getItem("${THEME_KEY}");d.classList.toggle("dark",t==="dark"||(t==="system"&&m.matches));}a();m.addEventListener("change",a);addEventListener("storage",a);}catch(e){}})();`;
