/**
 * The invoice templates (/templates) in Dutch, German, French and Spanish,
 * served at /nl/templates, /de/templates, /fr/templates and /es/templates.
 * Trade slugs stay the same in every language, so pages map one to one.
 */

import { lineId, type InvoiceDraft } from "@/modules/tools/invoice-draft";
import { TRADES, type Trade } from "@/modules/tools/trades";
import { DE } from "./de";
import { ES } from "./es";
import { FR } from "./fr";
import { NL } from "./nl";
import type { TradeTexts } from "./types";

export const TEMPLATE_LOCALES = ["nl", "de", "fr", "es"] as const;
export type TemplateLocale = (typeof TEMPLATE_LOCALES)[number];
export type AnyTemplateLocale = "en" | TemplateLocale;

export function isTemplateLocale(value: unknown): value is TemplateLocale {
  return typeof value === "string" && (TEMPLATE_LOCALES as readonly string[]).includes(value);
}

const TEXTS: Record<TemplateLocale, TradeTexts> = { nl: NL, de: DE, fr: FR, es: ES };

/** The path of the template list or one template in a language. */
export function templatePath(locale: AnyTemplateLocale, slug?: string): string {
  const base = locale === "en" ? "/templates" : `/${locale}/templates`;
  return slug ? `${base}/${slug}` : base;
}

/** hreflang links for a template page (or the list) in every language. */
export function templateAlternates(slug?: string): Record<string, string> {
  const out: Record<string, string> = { "x-default": templatePath("en", slug), en: templatePath("en", slug) };
  for (const l of TEMPLATE_LOCALES) out[l] = templatePath(l, slug);
  return out;
}

export type TemplateWords = {
  langName: string;
  /** "Free {trade} invoice template", with {trade} the lower-case name. */
  h1: (name: string, plural: string) => string;
  metaDescription: (intro: string) => string;
  breadcrumb: string;
  use: string;
  useNote: string;
  tipsFor: (plural: string) => string;
  exampleNote: string;
  questions: string;
  others: string;
  issue: string;
  due: string;
  fromName: (name: string) => string;
  fromDetails: string;
  toDetails: string;
  pay: string;
  faq: Array<{ q: string; a: string }>;
  mustTitle: string;
  mustBody: string;
  must: string[];
  listTitle: string;
  listEyebrow: string;
  listBody: string;
  listMetaTitle: string;
  listMetaDescription: string;
  blank: string;
  otherLanguages: string;
};

export const TEMPLATE_WORDS: Record<AnyTemplateLocale, TemplateWords> = {
  en: {
    langName: "English",
    h1: (n) => `Free ${n.toLowerCase()} invoice template`,
    metaDescription: (i) => `${i} Fill it in and download it as a PDF. Free, no sign-up.`,
    breadcrumb: "Invoice templates",
    use: "Use this template",
    useNote: "Free, no sign-up. Download as PDF.",
    tipsFor: (p) => `Tips for ${p}`,
    exampleNote: "Example · prices are only a guide",
    questions: "Questions",
    others: "Other templates",
    issue: "On the day you send it",
    due: "14 days later",
    fromName: (n) => `Your ${n.toLowerCase()} business`,
    fromDetails: "Street 1, 1234 AB City\nhello@yourbusiness.com\nVAT number: (yours)",
    toDetails: "Customer street 10\n1234 CD City",
    pay: "Please pay within 14 days to the account below, mentioning the invoice number.\nIBAN: (your IBAN)",
    faq: [
      { q: "Is it really free?", a: "Yes. No account, no trial and no watermark. The invoice maker runs in your browser, and what you type stays on your device." },
      { q: "How do I get a PDF on my phone?", a: "Tap Download PDF. Your phone opens its print screen: choose “Save as PDF” and save it. Then send it by email or WhatsApp like any other file." },
      { q: "Can I change the VAT rate?", a: "Yes, per line. The examples use 21%; put in the rate that applies to you, or 0 if you don't charge VAT." },
      { q: "What does Meridian add?", a: "With a free account you send invoices as a link, see when they're opened, let customers pay by scanning a QR code, and keep quotes, customers and payments in one place." },
    ],
    mustTitle: "What goes on an invoice",
    mustBody: "In most of Europe, an invoice to another business needs these. Rules differ a little per country, so check with your tax office or bookkeeper if you're unsure.",
    must: [],
    listTitle: "Invoice templates for your trade",
    listEyebrow: "Free · no sign-up",
    listBody: "Each one comes with the lines your trade usually needs and tips on what to put on it. Open one, change it to your own work and prices, and download a PDF.",
    listMetaTitle: "Free invoice templates for every trade",
    listMetaDescription: "Free invoice templates for plumbers, electricians, cleaners, painters, gardeners and more. Fill one in and download it as a PDF, no sign-up.",
    blank: "Start with a blank invoice",
    otherLanguages: "Also in",
  },
  nl: {
    langName: "Nederlands",
    h1: (_n, p) => `Gratis factuursjabloon voor ${p}`,
    metaDescription: (i) => `${i} Vul het in en download het als pdf. Gratis, zonder account.`,
    breadcrumb: "Factuursjablonen",
    use: "Gebruik dit sjabloon",
    useNote: "Gratis, zonder account. Download als pdf.",
    tipsFor: (p) => `Tips voor ${p}`,
    exampleNote: "Voorbeeld · prijzen zijn alleen een richtlijn",
    questions: "Vragen",
    others: "Andere sjablonen",
    issue: "Op de dag dat je hem verstuurt",
    due: "14 dagen later",
    fromName: (n) => `Jouw bedrijf (${n.toLowerCase()})`,
    fromDetails: "Straat 1, 1234 AB Plaats\nhallo@jouwbedrijf.nl\nBtw-nummer: (het jouwe)",
    toDetails: "Klantstraat 10\n1234 CD Plaats",
    pay: "Graag binnen 14 dagen betalen op onderstaande rekening, onder vermelding van het factuurnummer.\nIBAN: (jouw IBAN)",
    faq: [
      { q: "Is het echt gratis?", a: "Ja. Geen account, geen proefperiode en geen watermerk. De factuurmaker werkt in je browser, en wat je typt blijft op je apparaat." },
      { q: "Hoe krijg ik een pdf op mijn telefoon?", a: "Tik op Download PDF. Je telefoon opent het afdrukscherm: kies ‘Opslaan als pdf’ en bewaar het. Stuur het daarna per e-mail of WhatsApp zoals elk ander bestand." },
      { q: "Kan ik het btw-tarief aanpassen?", a: "Ja, per regel. De voorbeelden gebruiken 21%; vul het tarief in dat voor jou geldt, of 0 als je geen btw rekent." },
      { q: "Wat voegt Meridian toe?", a: "Met een gratis account stuur je facturen als link, zie je wanneer ze geopend zijn, betalen klanten door een QR-code te scannen en heb je offertes, klanten en betalingen op één plek." },
    ],
    mustTitle: "Wat er op een factuur moet",
    mustBody: "In het grootste deel van Europa heeft een factuur aan een ander bedrijf dit nodig. Regels verschillen een beetje per land, dus check het bij de Belastingdienst of je boekhouder als je twijfelt.",
    must: ["Je bedrijfsnaam en adres", "Je btw-nummer als je btw rekent, en je KvK-nummer als je land dat vraagt", "Naam en adres van de klant", "Een uniek factuurnummer dat doorloopt vanaf het vorige", "De factuurdatum, en wanneer het werk is gedaan", "Wat je deed of verkocht, hoeveel en tegen welke prijs", "Het btw-tarief, het btw-bedrag en het totaal", "Wanneer en hoe er betaald moet worden"],
    listTitle: "Factuursjablonen voor jouw vak",
    listEyebrow: "Gratis · zonder account",
    listBody: "Elk sjabloon heeft de regels die jouw vak meestal nodig heeft, met tips over wat erop moet. Open er een, pas het aan naar je eigen werk en prijzen, en download een pdf.",
    listMetaTitle: "Gratis factuursjablonen voor elk vak",
    listMetaDescription: "Gratis factuursjablonen voor loodgieters, elektriciens, schoonmakers, schilders, hoveniers en meer. Vul er een in en download een pdf, zonder account.",
    blank: "Begin met een lege factuur",
    otherLanguages: "Ook in",
  },
  de: {
    langName: "Deutsch",
    h1: (n) => `Kostenlose Rechnungsvorlage für ${n}`,
    metaDescription: (i) => `${i} Ausfüllen und als PDF herunterladen. Kostenlos, ohne Anmeldung.`,
    breadcrumb: "Rechnungsvorlagen",
    use: "Vorlage verwenden",
    useNote: "Kostenlos, ohne Anmeldung. Als PDF herunterladen.",
    tipsFor: (p) => `Tipps für ${p}`,
    exampleNote: "Beispiel · Preise sind nur ein Richtwert",
    questions: "Fragen",
    others: "Weitere Vorlagen",
    issue: "Am Tag, an dem du sie sendest",
    due: "14 Tage später",
    fromName: (n) => `Dein Betrieb (${n})`,
    fromDetails: "Straße 1, 12345 Stadt\nhallo@deinbetrieb.de\nUSt-IdNr.: (deine)",
    toDetails: "Kundenstraße 10\n12345 Stadt",
    pay: "Bitte innerhalb von 14 Tagen unter Angabe der Rechnungsnummer auf das unten genannte Konto überweisen.\nIBAN: (deine IBAN)",
    faq: [
      { q: "Ist es wirklich kostenlos?", a: "Ja. Kein Konto, keine Testphase und kein Wasserzeichen. Der Rechnungsgenerator läuft in deinem Browser, und was du eingibst, bleibt auf deinem Gerät." },
      { q: "Wie bekomme ich ein PDF auf dem Handy?", a: "Tippe auf Download PDF. Dein Handy öffnet den Druckdialog: Wähle „Als PDF speichern“. Dann schickst du es per E-Mail oder WhatsApp wie jede andere Datei." },
      { q: "Kann ich den MwSt.-Satz ändern?", a: "Ja, pro Zeile. Die Beispiele nutzen 21 %; trag den Satz ein, der für dich gilt (in Deutschland meist 19 %), oder 0 als Kleinunternehmer." },
      { q: "Was bringt Meridian zusätzlich?", a: "Mit einem kostenlosen Konto verschickst du Rechnungen als Link, siehst, wann sie geöffnet werden, Kunden zahlen per QR-Code, und Angebote, Kunden und Zahlungen sind an einem Ort." },
    ],
    mustTitle: "Was auf eine Rechnung gehört",
    mustBody: "In den meisten Ländern Europas braucht eine Rechnung an ein anderes Unternehmen diese Angaben. Die Regeln unterscheiden sich etwas je nach Land; frag im Zweifel dein Finanzamt oder deine Steuerberatung.",
    must: ["Name und Anschrift deines Betriebs", "Deine USt-IdNr. oder Steuernummer, und die Handelsregisternummer, wenn dein Land sie verlangt", "Name und Anschrift des Kunden", "Eine fortlaufende, einmalige Rechnungsnummer", "Das Rechnungsdatum und wann die Leistung erbracht wurde", "Was du geleistet oder verkauft hast, Menge und Preis", "MwSt.-Satz, MwSt.-Betrag und Gesamtbetrag", "Wann und wie bezahlt werden soll"],
    listTitle: "Rechnungsvorlagen für dein Handwerk",
    listEyebrow: "Kostenlos · ohne Anmeldung",
    listBody: "Jede Vorlage enthält die Zeilen, die dein Beruf meist braucht, und Tipps, was draufgehört. Öffne eine, passe sie an deine Arbeit und Preise an und lade ein PDF herunter.",
    listMetaTitle: "Kostenlose Rechnungsvorlagen für jeden Beruf",
    listMetaDescription: "Kostenlose Rechnungsvorlagen für Klempner, Elektriker, Reinigungskräfte, Maler, Gärtner und mehr. Ausfüllen und als PDF herunterladen, ohne Anmeldung.",
    blank: "Mit einer leeren Rechnung beginnen",
    otherLanguages: "Auch auf",
  },
  fr: {
    langName: "Français",
    h1: (_n, p) => `Modèle de facture gratuit pour ${p}`,
    metaDescription: (i) => `${i} Remplissez-le et téléchargez-le en PDF. Gratuit, sans inscription.`,
    breadcrumb: "Modèles de facture",
    use: "Utiliser ce modèle",
    useNote: "Gratuit, sans inscription. Téléchargement en PDF.",
    tipsFor: (p) => `Conseils pour ${p}`,
    exampleNote: "Exemple · les prix sont indicatifs",
    questions: "Questions",
    others: "Autres modèles",
    issue: "Le jour de l'envoi",
    due: "14 jours plus tard",
    fromName: (n) => `Votre entreprise (${n.toLowerCase()})`,
    fromDetails: "1 rue de l'Exemple, 75000 Ville\nbonjour@votreentreprise.fr\nN° TVA : (le vôtre)",
    toDetails: "10 rue du Client\n75000 Ville",
    pay: "Merci de régler sous 14 jours sur le compte ci-dessous, en indiquant le numéro de facture.\nIBAN : (votre IBAN)",
    faq: [
      { q: "C'est vraiment gratuit ?", a: "Oui. Pas de compte, pas d'essai, pas de filigrane. L'outil fonctionne dans votre navigateur, et ce que vous saisissez reste sur votre appareil." },
      { q: "Comment obtenir un PDF sur mon téléphone ?", a: "Touchez Download PDF. Votre téléphone ouvre l'écran d'impression : choisissez « Enregistrer en PDF ». Envoyez-le ensuite par e-mail ou WhatsApp comme n'importe quel fichier." },
      { q: "Puis-je changer le taux de TVA ?", a: "Oui, ligne par ligne. Les exemples utilisent 21 % ; indiquez le taux qui s'applique à vous (20 % en France), ou 0 si vous êtes en franchise de TVA." },
      { q: "Qu'apporte Meridian en plus ?", a: "Avec un compte gratuit, vous envoyez vos factures par lien, voyez quand elles sont ouvertes, vos clients paient en scannant un QR code, et devis, clients et paiements sont réunis au même endroit." },
    ],
    mustTitle: "Ce qui doit figurer sur une facture",
    mustBody: "Dans la plupart des pays d'Europe, une facture à une autre entreprise doit comporter ces mentions. Les règles varient un peu selon le pays : en cas de doute, demandez à l'administration fiscale ou à votre comptable.",
    must: ["Le nom et l'adresse de votre entreprise", "Votre numéro de TVA si vous facturez la TVA, et votre SIREN ou numéro d'immatriculation si votre pays le demande", "Le nom et l'adresse du client", "Un numéro de facture unique qui suit le précédent", "La date de facture et la date des travaux", "Ce que vous avez fait ou vendu, la quantité et le prix", "Le taux et le montant de TVA, et le total", "Quand et comment payer"],
    listTitle: "Modèles de facture pour votre métier",
    listEyebrow: "Gratuit · sans inscription",
    listBody: "Chaque modèle contient les lignes dont votre métier a besoin et des conseils sur ce qu'il faut y mettre. Ouvrez-en un, adaptez-le à votre travail et vos prix, et téléchargez un PDF.",
    listMetaTitle: "Modèles de facture gratuits pour chaque métier",
    listMetaDescription: "Modèles de facture gratuits pour plombiers, électriciens, agents d'entretien, peintres, jardiniers et plus. Remplissez-en un et téléchargez un PDF, sans inscription.",
    blank: "Commencer avec une facture vierge",
    otherLanguages: "Aussi en",
  },
  es: {
    langName: "Español",
    h1: (_n, p) => `Plantilla de factura gratis para ${p}`,
    metaDescription: (i) => `${i} Rellénala y descárgala en PDF. Gratis, sin registro.`,
    breadcrumb: "Plantillas de factura",
    use: "Usar esta plantilla",
    useNote: "Gratis, sin registro. Descarga en PDF.",
    tipsFor: (p) => `Consejos para ${p}`,
    exampleNote: "Ejemplo · los precios son orientativos",
    questions: "Preguntas",
    others: "Otras plantillas",
    issue: "El día que la envíes",
    due: "14 días después",
    fromName: (n) => `Tu negocio (${n.toLowerCase()})`,
    fromDetails: "Calle Ejemplo 1, 28000 Ciudad\nhola@tunegocio.es\nNIF/CIF: (el tuyo)",
    toDetails: "Calle del Cliente 10\n28000 Ciudad",
    pay: "Por favor, paga en 14 días en la cuenta indicada, mencionando el número de factura.\nIBAN: (tu IBAN)",
    faq: [
      { q: "¿De verdad es gratis?", a: "Sí. Sin cuenta, sin prueba y sin marca de agua. El generador funciona en tu navegador y lo que escribes se queda en tu dispositivo." },
      { q: "¿Cómo consigo un PDF en el móvil?", a: "Toca Download PDF. El móvil abre la pantalla de impresión: elige «Guardar como PDF». Después envíalo por email o WhatsApp como cualquier archivo." },
      { q: "¿Puedo cambiar el tipo de IVA?", a: "Sí, en cada línea. Los ejemplos usan el 21 %; pon el tipo que te corresponda, o 0 si no cobras IVA." },
      { q: "¿Qué añade Meridian?", a: "Con una cuenta gratis envías facturas como enlace, ves cuándo se abren, tus clientes pagan escaneando un código QR y tienes presupuestos, clientes y cobros en un solo sitio." },
    ],
    mustTitle: "Qué debe llevar una factura",
    mustBody: "En casi toda Europa, una factura a otra empresa necesita estos datos. Las normas cambian un poco según el país; si dudas, consulta a Hacienda o a tu gestor.",
    must: ["El nombre y la dirección de tu negocio", "Tu NIF o número de IVA, y el registro mercantil si tu país lo pide", "El nombre y la dirección del cliente", "Un número de factura único y correlativo", "La fecha de la factura y cuándo se hizo el trabajo", "Qué hiciste o vendiste, cuántas unidades y a qué precio", "El tipo y la cuota de IVA, y el total", "Cuándo y cómo pagar"],
    listTitle: "Plantillas de factura para tu oficio",
    listEyebrow: "Gratis · sin registro",
    listBody: "Cada plantilla trae las líneas que tu oficio suele necesitar y consejos sobre qué incluir. Abre una, cámbiala con tu trabajo y tus precios, y descarga un PDF.",
    listMetaTitle: "Plantillas de factura gratis para cada oficio",
    listMetaDescription: "Plantillas de factura gratis para fontaneros, electricistas, limpieza, pintores, jardineros y más. Rellena una y descarga un PDF, sin registro.",
    blank: "Empezar con una factura en blanco",
    otherLanguages: "También en",
  },
};

/** A trade with its texts in the language; English when a text is missing. */
export function localizeTrade(trade: Trade, locale: TemplateLocale): Trade {
  const t = TEXTS[locale][trade.slug];
  if (!t) return trade;
  const [name, plural, intro, lines, note, tips] = t;
  const pay = TEMPLATE_WORDS[locale].pay;
  return {
    ...trade,
    name,
    plural,
    intro,
    lines: trade.lines.map(([d, q, p, v], i) => [lines[i] ?? d, q, p, v]),
    notes: note ? `${pay}\n${note}` : pay,
    tips: [...tips],
  };
}

export function localTrades(locale: TemplateLocale): Trade[] {
  return TRADES.map((t) => localizeTrade(t, locale));
}

/** The example invoice for a translated template. */
export function localTradeDraft(trade: Trade, locale: TemplateLocale, issueDate: string, dueDate: string): InvoiceDraft {
  const w = TEMPLATE_WORDS[locale];
  return {
    from: { name: w.fromName(trade.name), details: w.fromDetails },
    to: { name: trade.customer, details: w.toDetails },
    number: "001",
    issueDate,
    dueDate,
    currency: "EUR",
    lines: trade.lines.map(([description, quantity, price, vat]) => ({ id: lineId(), description, quantity, price, vat })),
    notes: trade.notes,
    badge: true,
    lang: locale,
  };
}
