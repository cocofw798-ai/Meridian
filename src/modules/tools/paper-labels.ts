/**
 * Words printed on a free-maker invoice, per language, so the PDF can be in
 * the language of the person sending it. Small on purpose: the maker loads it.
 */

export const PAPER_LANGS = ["en", "nl", "de", "fr", "es"] as const;
export type PaperLang = (typeof PAPER_LANGS)[number];

export function isPaperLang(value: unknown): value is PaperLang {
  return typeof value === "string" && (PAPER_LANGS as readonly string[]).includes(value);
}

export const PAPER_LANG_NAMES: Record<PaperLang, string> = { en: "English", nl: "Nederlands", de: "Deutsch", fr: "Français", es: "Español" };

export const PAPER_INTL: Record<PaperLang, string> = { en: "en-GB", nl: "nl-NL", de: "de-DE", fr: "fr-FR", es: "es-ES" };

export type PaperLabels = {
  title: string;
  customer: string;
  firstDate: string;
  secondDate: string;
  total: string;
  notesHeading: string;
  badge: string;
  number: string;
  description: string;
  qty: string;
  price: string;
  vat: string;
  amount: string;
  subtotal: string;
};

export const PAPER_LABELS: Record<PaperLang, PaperLabels> = {
  en: { title: "Invoice", customer: "Bill to", firstDate: "Invoice date", secondDate: "Due date", total: "Total", notesHeading: "Payment details", badge: "Made with Meridian, the free invoice maker", number: "No.", description: "Description", qty: "Qty", price: "Price", vat: "VAT", amount: "Amount", subtotal: "Subtotal" },
  nl: { title: "Factuur", customer: "Factuur aan", firstDate: "Factuurdatum", secondDate: "Vervaldatum", total: "Totaal", notesHeading: "Betaalgegevens", badge: "Gemaakt met Meridian, de gratis factuurmaker", number: "Nr.", description: "Omschrijving", qty: "Aantal", price: "Prijs", vat: "Btw", amount: "Bedrag", subtotal: "Subtotaal" },
  de: { title: "Rechnung", customer: "Rechnung an", firstDate: "Rechnungsdatum", secondDate: "Fällig am", total: "Gesamt", notesHeading: "Zahlungsinformationen", badge: "Erstellt mit Meridian, dem kostenlosen Rechnungsgenerator", number: "Nr.", description: "Beschreibung", qty: "Menge", price: "Preis", vat: "MwSt.", amount: "Betrag", subtotal: "Zwischensumme" },
  fr: { title: "Facture", customer: "Facturé à", firstDate: "Date de facture", secondDate: "Échéance", total: "Total", notesHeading: "Modalités de paiement", badge: "Créé avec Meridian, l'outil de facturation gratuit", number: "N°", description: "Description", qty: "Qté", price: "Prix", vat: "TVA", amount: "Montant", subtotal: "Sous-total" },
  es: { title: "Factura", customer: "Facturar a", firstDate: "Fecha de factura", secondDate: "Vencimiento", total: "Total", notesHeading: "Datos de pago", badge: "Hecho con Meridian, el generador de facturas gratis", number: "N.º", description: "Descripción", qty: "Cant.", price: "Precio", vat: "IVA", amount: "Importe", subtotal: "Subtotal" },
};
