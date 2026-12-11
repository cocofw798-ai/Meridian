/**
 * Runs before the page paints. The opening screen shows once per visit and
 * never on pages customers open (forms, quotes, invoices), nor on the sign-in
 * screens, which assemble themselves instead.
 */
export const INTRO_BOOT_SCRIPT = `(function(){var d=document.documentElement,p=location.pathname,s=sessionStorage;d.classList.add("js");try{var c=/^\\/(q|i|f|dev|demo\\/quote|demo\\/invoice)(\\/|$)/.test(p);if(c||/^\\/(login|register|forgot-password|reset-password|check-email|welcome|tools|templates)(\\/|$)/.test(p)||s.getItem("meridian-intro"))d.dataset.intro="off";if(!c)s.setItem("meridian-intro","1");}catch(e){d.dataset.intro="off";}})();`;
