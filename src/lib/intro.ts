/**
 * Runs before the page paints. The opening screen shows once per visit and
 * never on pages customers open (forms, quotes, invoices).
 */
export const INTRO_BOOT_SCRIPT = `(function(){var d=document.documentElement;d.classList.add("js");try{if(/^\\/(q|i|f|dev|demo\\/quote|demo\\/invoice)(\\/|$)/.test(location.pathname)||sessionStorage.getItem("meridian-intro"))d.dataset.intro="off";else sessionStorage.setItem("meridian-intro","1");}catch(e){d.dataset.intro="off";}})();`;
