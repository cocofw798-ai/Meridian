/**
 * Texts on the pages customers open (quote, invoice, inquiry form), in the
 * customer's language. The English text is the key, so a missing
 * translation falls back to English instead of breaking. Customers are
 * addressed formally (u, Sie, vous, usted), as a business would.
 */

export const LOCALES = ["en", "nl", "de", "fr", "es"] as const;
export type Locale = (typeof LOCALES)[number];

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/**
 * The customer's language from the browser's Accept-Language header, or an
 * explicit ?lang= choice. English when nothing matches.
 */
export function pickLocale(acceptLanguage: string | null | undefined, override?: unknown): Locale {
  if (isLocale(override)) return override;
  const wanted = (acceptLanguage ?? "")
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().toLowerCase().split(";");
      const q = params.find((p) => p.trim().startsWith("q="));
      return { lang: tag.split("-")[0], q: q ? Number(q.trim().slice(2)) || 0 : 1 };
    })
    .filter((w) => w.lang && w.q > 0)
    .sort((a, b) => b.q - a.q);
  for (const w of wanted) if (isLocale(w.lang)) return w.lang;
  return "en";
}

/** The locale to hand to Intl for numbers and dates. */
export function intlLocale(locale: Locale): string {
  return { en: "en", nl: "nl-NL", de: "de-DE", fr: "fr-FR", es: "es-ES" }[locale];
}

type Dictionary = Record<string, string>;

const nl: Dictionary = {
  "A credit note from": "Een creditnota van",
  "Credit note": "Creditnota",
  "Credit note date": "Datum creditnota",
  "Corrects invoice": "Corrigeert factuur",
  "This credit note corrects invoice {number}: {amount} less to pay.": "Deze creditnota corrigeert factuur {number}: {amount} minder te betalen.",
  "This credit note has been cancelled.": "Deze creditnota is geannuleerd.",
  Credited: "Gecrediteerd",
  "Credited in full. Nothing is due.": "Volledig gecrediteerd. U hoeft niets te betalen.",
  "Deposit due now": "Aanbetaling nu te betalen",
  "Still to pay": "Nog te betalen",
  "Paid so far": "Al betaald",
  "Deposit ({percent})": "Aanbetaling ({percent})",
  "Starting at": "Vanaf",
  "Choose an option": "Kies een optie",
  "Recommended": "Aanbevolen",
  "Included in every option": "In elke optie inbegrepen",
  "Optional extras": "Extra opties",
  "Tick what you'd like to add.": "Vink aan wat u erbij wilt.",
  "Your choice": "Uw keuze",
  "Choose one of the options first.": "Kies eerst een van de opties.",
  "Deposit to start ({percent})": "Aanbetaling vooraf ({percent})",
  "Payments received": "Ontvangen betalingen",
  "Please pay the deposit of {amount} first.": "Betaal eerst de aanbetaling van {amount}.",
  "Pay online": "Online betalen",
  "Opens a secure payment page from {business}.": "Opent een beveiligde betaalpagina van {business}.",
  "Or pay by bank transfer": "Of betaal per overschrijving",
  "A quote from": "Een offerte van",
  "An invoice from": "Een factuur van",
  "Accepted and signed by {name}": "Geaccepteerd en ondertekend door {name}",
  "You accepted this quote": "U heeft deze offerte geaccepteerd",
  "{date} · Your answer has gone straight to {business}.": "{date} · Uw antwoord is direct naar {business} gestuurd.",
  "You declined this quote.": "U heeft deze offerte afgewezen.",
  "You declined this quote on {date}.": "U heeft deze offerte op {date} afgewezen.",
  "This quote expired on {date}. Please ask {business} for a new one.": "Deze offerte is verlopen op {date}. Vraag {business} om een nieuwe.",
  "For {name}": "Voor {name}",
  Total: "Totaal",
  Date: "Datum",
  "Valid until": "Geldig tot",
  "No end date": "Geen einddatum",
  "{rate} tax": "{rate} btw",
  Subtotal: "Subtotaal",
  Tax: "Btw",
  "Note from {business}": "Notitie van {business}",
  Photos: "Foto's",
  Messages: "Berichten",
  "Questions about this quote?": "Vragen over deze offerte?",
  "Ask {business} here. Your message and their answer stay on this page.":
    "Stel uw vraag hier aan {business}. Uw bericht en het antwoord blijven op deze pagina staan.",
  "Secure link · only people with this link can see it": "Beveiligde link · alleen wie deze link heeft, kan dit zien",
  "Print or save as PDF": "Afdrukken of opslaan als pdf",
  "Sent with": "Verstuurd met",
  "This quote isn't available": "Deze offerte is niet beschikbaar",
  "This invoice isn't available": "Deze factuur is niet beschikbaar",
  "The link may be old, or the business is revising it. Please contact them for an up-to-date link.":
    "De link is misschien verouderd, of het bedrijf past het document aan. Neem contact met hen op voor een actuele link.",
  From: "Van",
  "Bill to": "Factuur aan",
  "VAT / Reg. no. {id}": "Btw / KvK-nr. {id}",
  "Paid, thank you!": "Betaald, dank u wel!",
  "This invoice has been cancelled. Nothing is due.": "Deze factuur is geannuleerd. U hoeft niets te betalen.",
  "This invoice was due on {date}.": "Deze factuur moest uiterlijk {date} betaald zijn.",
  "Amount due": "Te betalen",
  "Invoice date": "Factuurdatum",
  "Due date": "Vervaldatum",
  "How to pay": "Zo betaalt u",
  "Please mention {number} with your payment.": "Vermeld {number} bij uw betaling.",
  "Scan with your banking app to pay": "Scan met uw bank-app om te betalen",
  Copy: "Kopiëren",
  Copied: "Gekopieerd",
  "Accept quote": "Offerte accepteren",
  Decline: "Afwijzen",
  "You're accepting this quote for {total}. Your answer goes straight to the business.":
    "U accepteert deze offerte voor {total}. Uw antwoord gaat direct naar het bedrijf.",
  "Your full name, as your signature": "Uw volledige naam, als handtekening",
  "Accept and sign": "Accepteren en ondertekenen",
  "Go back": "Terug",
  "Decline this quote? You can still contact the business if you change your mind.":
    "Deze offerte afwijzen? U kunt altijd nog contact opnemen met het bedrijf als u van gedachten verandert.",
  "Why? (optional)": "Waarom? (optioneel)",
  "For example: the price, the timing, or we went with someone else.": "Bijvoorbeeld: de prijs, de planning, of we kozen voor een ander.",
  "Yes, decline": "Ja, afwijzen",
  "Sending…": "Versturen…",
  You: "U",
  "Message {business}": "Bericht aan {business}",
  "Ask a question or for a change, for example a different start date.":
    "Stel een vraag of vraag om een wijziging, bijvoorbeeld een andere startdatum.",
  "Send message": "Bericht versturen",
  "Please fix the highlighted field.": "Controleer het gemarkeerde veld.",
  "This quote is not available.": "Deze offerte is niet beschikbaar.",
  "Type your full name to accept.": "Typ uw volledige naam om te accepteren.",
  "Use at most {n} characters.": "Gebruik maximaal {n} tekens.",
  "This quote has already been answered.": "Deze offerte is al beantwoord.",
  "This quote has expired. Please contact the business for a new one.": "Deze offerte is verlopen. Neem contact op met het bedrijf voor een nieuwe.",
  "This quote is no longer available.": "Deze offerte is niet meer beschikbaar.",
  "This quote is closed for messages.": "Bij deze offerte kunnen geen berichten meer worden geplaatst.",
  "You've sent several messages just now. Please wait a few minutes.": "U heeft net meerdere berichten gestuurd. Wacht een paar minuten.",
  "Write a message first.": "Schrijf eerst een bericht.",
  "That's a bit long. Please shorten it.": "Dat is wat lang. Maak het iets korter.",
  "Something went wrong. Please try again.": "Er ging iets mis. Probeer het opnieuw.",
  "Messages aren't available yet. Please contact the business directly.":
    "Berichten zijn nog niet beschikbaar. Neem rechtstreeks contact op met het bedrijf.",
  "Sent. The business will see your message.": "Verstuurd. Het bedrijf ziet uw bericht.",
  "Check your message.": "Controleer uw bericht.",
  "Contact {business}": "Neem contact op met {business}",
  "Send a message and they'll get back to you.": "Stuur een bericht, dan nemen ze contact met u op.",
  "This form isn't available": "Dit formulier is niet beschikbaar",
  "The link may be old, or the business has turned the form off.": "De link is misschien verouderd, of het bedrijf heeft het formulier uitgezet.",
  "Thanks, your message was sent.": "Bedankt, uw bericht is verstuurd.",
  "They'll get back to you as soon as they can.": "Ze nemen zo snel mogelijk contact met u op.",
  "Your name": "Uw naam",
  Email: "E-mail",
  Phone: "Telefoon",
  "Email or phone, whichever you prefer.": "E-mail of telefoon, wat u het prettigst vindt.",
  "Company (optional)": "Bedrijf (optioneel)",
  "How can they help?": "Waarmee kunnen ze u helpen?",
  "Please check the highlighted fields.": "Controleer de gemarkeerde velden.",
  "This form is not available.": "Dit formulier is niet beschikbaar.",
  "This form is no longer accepting inquiries.": "Dit formulier neemt geen aanvragen meer aan.",
  "This form is receiving a lot of messages right now. Please try again in an hour.":
    "Dit formulier ontvangt nu veel berichten. Probeer het over een uur opnieuw.",
  "We couldn't send your message. Please try again.": "We konden uw bericht niet versturen. Probeer het opnieuw.",
  "Enter a name.": "Vul een naam in.",
  "Enter a valid email address.": "Vul een geldig e-mailadres in.",
  "Use digits, spaces and + ( ) - . / only.": "Gebruik alleen cijfers, spaties en + ( ) - . /",
  "Leave an email address or a phone number so they can reply.": "Laat een e-mailadres of telefoonnummer achter, zodat ze kunnen reageren.",
  "Write something first.": "Schrijf eerst iets.",
};

const de: Dictionary = {
  "A credit note from": "Eine Gutschrift von",
  "Credit note": "Gutschrift",
  "Credit note date": "Datum der Gutschrift",
  "Corrects invoice": "Korrigiert Rechnung",
  "This credit note corrects invoice {number}: {amount} less to pay.": "Diese Gutschrift korrigiert Rechnung {number}: {amount} weniger zu zahlen.",
  "This credit note has been cancelled.": "Diese Gutschrift wurde storniert.",
  Credited: "Gutgeschrieben",
  "Credited in full. Nothing is due.": "Vollständig gutgeschrieben. Es ist nichts zu zahlen.",
  "Deposit due now": "Jetzt fällige Anzahlung",
  "Still to pay": "Noch zu zahlen",
  "Paid so far": "Bereits bezahlt",
  "Deposit ({percent})": "Anzahlung ({percent})",
  "Starting at": "Ab",
  "Choose an option": "Wählen Sie eine Option",
  "Recommended": "Empfohlen",
  "Included in every option": "In jeder Option enthalten",
  "Optional extras": "Optionale Extras",
  "Tick what you'd like to add.": "Kreuzen Sie an, was Sie hinzufügen möchten.",
  "Your choice": "Ihre Wahl",
  "Choose one of the options first.": "Bitte wählen Sie zuerst eine der Optionen.",
  "Deposit to start ({percent})": "Anzahlung vorab ({percent})",
  "Payments received": "Erhaltene Zahlungen",
  "Please pay the deposit of {amount} first.": "Bitte zahlen Sie zuerst die Anzahlung von {amount}.",
  "Pay online": "Online bezahlen",
  "Opens a secure payment page from {business}.": "Öffnet eine sichere Zahlungsseite von {business}.",
  "Or pay by bank transfer": "Oder per Überweisung bezahlen",
  "A quote from": "Ein Angebot von",
  "An invoice from": "Eine Rechnung von",
  "Accepted and signed by {name}": "Angenommen und unterschrieben von {name}",
  "You accepted this quote": "Sie haben dieses Angebot angenommen",
  "{date} · Your answer has gone straight to {business}.": "{date} · Ihre Antwort wurde direkt an {business} gesendet.",
  "You declined this quote.": "Sie haben dieses Angebot abgelehnt.",
  "You declined this quote on {date}.": "Sie haben dieses Angebot am {date} abgelehnt.",
  "This quote expired on {date}. Please ask {business} for a new one.":
    "Dieses Angebot ist am {date} abgelaufen. Bitte fragen Sie {business} nach einem neuen.",
  "For {name}": "Für {name}",
  Total: "Gesamt",
  Date: "Datum",
  "Valid until": "Gültig bis",
  "No end date": "Kein Enddatum",
  "{rate} tax": "{rate} MwSt.",
  Subtotal: "Zwischensumme",
  Tax: "MwSt.",
  "Note from {business}": "Hinweis von {business}",
  Photos: "Fotos",
  Messages: "Nachrichten",
  "Questions about this quote?": "Fragen zu diesem Angebot?",
  "Ask {business} here. Your message and their answer stay on this page.":
    "Fragen Sie {business} hier. Ihre Nachricht und die Antwort bleiben auf dieser Seite.",
  "Secure link · only people with this link can see it": "Sicherer Link · nur wer diesen Link hat, kann dies sehen",
  "Print or save as PDF": "Drucken oder als PDF speichern",
  "Sent with": "Gesendet mit",
  "This quote isn't available": "Dieses Angebot ist nicht verfügbar",
  "This invoice isn't available": "Diese Rechnung ist nicht verfügbar",
  "The link may be old, or the business is revising it. Please contact them for an up-to-date link.":
    "Der Link ist vielleicht veraltet, oder das Unternehmen überarbeitet das Dokument. Bitte fragen Sie nach einem aktuellen Link.",
  From: "Von",
  "Bill to": "Rechnung an",
  "VAT / Reg. no. {id}": "USt-IdNr. / Reg.-Nr. {id}",
  "Paid, thank you!": "Bezahlt, vielen Dank!",
  "This invoice has been cancelled. Nothing is due.": "Diese Rechnung wurde storniert. Es ist nichts zu zahlen.",
  "This invoice was due on {date}.": "Diese Rechnung war am {date} fällig.",
  "Amount due": "Fälliger Betrag",
  "Invoice date": "Rechnungsdatum",
  "Due date": "Fälligkeitsdatum",
  "How to pay": "So bezahlen Sie",
  "Please mention {number} with your payment.": "Bitte geben Sie bei der Zahlung {number} an.",
  "Scan with your banking app to pay": "Mit Ihrer Banking-App scannen und bezahlen",
  Copy: "Kopieren",
  Copied: "Kopiert",
  "Accept quote": "Angebot annehmen",
  Decline: "Ablehnen",
  "You're accepting this quote for {total}. Your answer goes straight to the business.":
    "Sie nehmen dieses Angebot über {total} an. Ihre Antwort geht direkt an das Unternehmen.",
  "Your full name, as your signature": "Ihr vollständiger Name als Unterschrift",
  "Accept and sign": "Annehmen und unterschreiben",
  "Go back": "Zurück",
  "Decline this quote? You can still contact the business if you change your mind.":
    "Dieses Angebot ablehnen? Sie können das Unternehmen weiterhin kontaktieren, falls Sie es sich anders überlegen.",
  "Why? (optional)": "Warum? (optional)",
  "For example: the price, the timing, or we went with someone else.":
    "Zum Beispiel: der Preis, der Zeitpunkt, oder wir haben uns für jemand anderen entschieden.",
  "Yes, decline": "Ja, ablehnen",
  "Sending…": "Wird gesendet…",
  You: "Sie",
  "Message {business}": "Nachricht an {business}",
  "Ask a question or for a change, for example a different start date.":
    "Stellen Sie eine Frage oder bitten Sie um eine Änderung, zum Beispiel einen anderen Starttermin.",
  "Send message": "Nachricht senden",
  "Please fix the highlighted field.": "Bitte prüfen Sie das markierte Feld.",
  "This quote is not available.": "Dieses Angebot ist nicht verfügbar.",
  "Type your full name to accept.": "Geben Sie Ihren vollständigen Namen ein, um anzunehmen.",
  "Use at most {n} characters.": "Höchstens {n} Zeichen.",
  "This quote has already been answered.": "Dieses Angebot wurde bereits beantwortet.",
  "This quote has expired. Please contact the business for a new one.":
    "Dieses Angebot ist abgelaufen. Bitte kontaktieren Sie das Unternehmen für ein neues.",
  "This quote is no longer available.": "Dieses Angebot ist nicht mehr verfügbar.",
  "This quote is closed for messages.": "Zu diesem Angebot sind keine Nachrichten mehr möglich.",
  "You've sent several messages just now. Please wait a few minutes.":
    "Sie haben gerade mehrere Nachrichten gesendet. Bitte warten Sie ein paar Minuten.",
  "Write a message first.": "Schreiben Sie zuerst eine Nachricht.",
  "That's a bit long. Please shorten it.": "Das ist etwas lang. Bitte kürzen Sie es.",
  "Something went wrong. Please try again.": "Etwas ist schiefgelaufen. Bitte versuchen Sie es erneut.",
  "Messages aren't available yet. Please contact the business directly.":
    "Nachrichten sind noch nicht verfügbar. Bitte kontaktieren Sie das Unternehmen direkt.",
  "Sent. The business will see your message.": "Gesendet. Das Unternehmen sieht Ihre Nachricht.",
  "Check your message.": "Bitte prüfen Sie Ihre Nachricht.",
  "Contact {business}": "{business} kontaktieren",
  "Send a message and they'll get back to you.": "Schreiben Sie eine Nachricht, Sie erhalten bald eine Antwort.",
  "This form isn't available": "Dieses Formular ist nicht verfügbar",
  "The link may be old, or the business has turned the form off.":
    "Der Link ist vielleicht veraltet, oder das Unternehmen hat das Formular deaktiviert.",
  "Thanks, your message was sent.": "Danke, Ihre Nachricht wurde gesendet.",
  "They'll get back to you as soon as they can.": "Sie erhalten so bald wie möglich eine Antwort.",
  "Your name": "Ihr Name",
  Email: "E-Mail",
  Phone: "Telefon",
  "Email or phone, whichever you prefer.": "E-Mail oder Telefon, wie Sie möchten.",
  "Company (optional)": "Firma (optional)",
  "How can they help?": "Wobei kann man Ihnen helfen?",
  "Please check the highlighted fields.": "Bitte prüfen Sie die markierten Felder.",
  "This form is not available.": "Dieses Formular ist nicht verfügbar.",
  "This form is no longer accepting inquiries.": "Über dieses Formular sind keine Anfragen mehr möglich.",
  "This form is receiving a lot of messages right now. Please try again in an hour.":
    "Dieses Formular erhält gerade sehr viele Nachrichten. Bitte versuchen Sie es in einer Stunde erneut.",
  "We couldn't send your message. Please try again.": "Ihre Nachricht konnte nicht gesendet werden. Bitte versuchen Sie es erneut.",
  "Enter a name.": "Bitte geben Sie einen Namen ein.",
  "Enter a valid email address.": "Bitte geben Sie eine gültige E-Mail-Adresse ein.",
  "Use digits, spaces and + ( ) - . / only.": "Nur Ziffern, Leerzeichen und + ( ) - . / verwenden.",
  "Leave an email address or a phone number so they can reply.": "Hinterlassen Sie eine E-Mail-Adresse oder Telefonnummer für die Antwort.",
  "Write something first.": "Schreiben Sie zuerst etwas.",
};

const fr: Dictionary = {
  "A credit note from": "Un avoir de",
  "Credit note": "Avoir",
  "Credit note date": "Date de l'avoir",
  "Corrects invoice": "Corrige la facture",
  "This credit note corrects invoice {number}: {amount} less to pay.": "Cet avoir corrige la facture {number} : {amount} de moins à payer.",
  "This credit note has been cancelled.": "Cet avoir a été annulé.",
  Credited: "Crédité",
  "Credited in full. Nothing is due.": "Entièrement crédité. Rien n'est dû.",
  "Deposit due now": "Acompte à régler maintenant",
  "Still to pay": "Reste à payer",
  "Paid so far": "Déjà payé",
  "Deposit ({percent})": "Acompte ({percent})",
  "Starting at": "À partir de",
  "Choose an option": "Choisissez une option",
  "Recommended": "Recommandé",
  "Included in every option": "Inclus dans chaque option",
  "Optional extras": "Options supplémentaires",
  "Tick what you'd like to add.": "Cochez ce que vous souhaitez ajouter.",
  "Your choice": "Votre choix",
  "Choose one of the options first.": "Choisissez d'abord l'une des options.",
  "Deposit to start ({percent})": "Acompte pour commencer ({percent})",
  "Payments received": "Paiements reçus",
  "Please pay the deposit of {amount} first.": "Veuillez d'abord régler l'acompte de {amount}.",
  "Pay online": "Payer en ligne",
  "Opens a secure payment page from {business}.": "Ouvre une page de paiement sécurisée de {business}.",
  "Or pay by bank transfer": "Ou payez par virement",
  "A quote from": "Un devis de",
  "An invoice from": "Une facture de",
  "Accepted and signed by {name}": "Accepté et signé par {name}",
  "You accepted this quote": "Vous avez accepté ce devis",
  "{date} · Your answer has gone straight to {business}.": "{date} · Votre réponse a été envoyée directement à {business}.",
  "You declined this quote.": "Vous avez refusé ce devis.",
  "You declined this quote on {date}.": "Vous avez refusé ce devis le {date}.",
  "This quote expired on {date}. Please ask {business} for a new one.": "Ce devis a expiré le {date}. Demandez-en un nouveau à {business}.",
  "For {name}": "Pour {name}",
  Total: "Total",
  Date: "Date",
  "Valid until": "Valable jusqu’au",
  "No end date": "Sans date de fin",
  "{rate} tax": "TVA {rate}",
  Subtotal: "Sous-total",
  Tax: "TVA",
  "Note from {business}": "Note de {business}",
  Photos: "Photos",
  Messages: "Messages",
  "Questions about this quote?": "Des questions sur ce devis ?",
  "Ask {business} here. Your message and their answer stay on this page.":
    "Posez votre question à {business} ici. Votre message et la réponse restent sur cette page.",
  "Secure link · only people with this link can see it": "Lien sécurisé · seules les personnes ayant ce lien peuvent le voir",
  "Print or save as PDF": "Imprimer ou enregistrer en PDF",
  "Sent with": "Envoyé avec",
  "This quote isn't available": "Ce devis n’est pas disponible",
  "This invoice isn't available": "Cette facture n’est pas disponible",
  "The link may be old, or the business is revising it. Please contact them for an up-to-date link.":
    "Le lien est peut-être ancien, ou l’entreprise est en train de modifier le document. Contactez-la pour obtenir un lien à jour.",
  From: "De",
  "Bill to": "Facturé à",
  "VAT / Reg. no. {id}": "TVA / N° d’entreprise {id}",
  "Paid, thank you!": "Payée, merci !",
  "This invoice has been cancelled. Nothing is due.": "Cette facture a été annulée. Rien n’est dû.",
  "This invoice was due on {date}.": "Cette facture était à régler le {date}.",
  "Amount due": "Montant dû",
  "Invoice date": "Date de facture",
  "Due date": "Date d’échéance",
  "How to pay": "Comment payer",
  "Please mention {number} with your payment.": "Merci d’indiquer {number} avec votre paiement.",
  "Scan with your banking app to pay": "Scannez avec votre appli bancaire pour payer",
  Copy: "Copier",
  Copied: "Copié",
  "Accept quote": "Accepter le devis",
  Decline: "Refuser",
  "You're accepting this quote for {total}. Your answer goes straight to the business.":
    "Vous acceptez ce devis pour {total}. Votre réponse est envoyée directement à l’entreprise.",
  "Your full name, as your signature": "Votre nom complet, en guise de signature",
  "Accept and sign": "Accepter et signer",
  "Go back": "Retour",
  "Decline this quote? You can still contact the business if you change your mind.":
    "Refuser ce devis ? Vous pourrez toujours contacter l’entreprise si vous changez d’avis.",
  "Why? (optional)": "Pourquoi ? (facultatif)",
  "For example: the price, the timing, or we went with someone else.": "Par exemple : le prix, les délais, ou nous avons choisi quelqu’un d’autre.",
  "Yes, decline": "Oui, refuser",
  "Sending…": "Envoi…",
  You: "Vous",
  "Message {business}": "Message à {business}",
  "Ask a question or for a change, for example a different start date.":
    "Posez une question ou demandez une modification, par exemple une autre date de début.",
  "Send message": "Envoyer le message",
  "Please fix the highlighted field.": "Veuillez corriger le champ indiqué.",
  "This quote is not available.": "Ce devis n’est pas disponible.",
  "Type your full name to accept.": "Saisissez votre nom complet pour accepter.",
  "Use at most {n} characters.": "{n} caractères maximum.",
  "This quote has already been answered.": "Ce devis a déjà reçu une réponse.",
  "This quote has expired. Please contact the business for a new one.": "Ce devis a expiré. Contactez l’entreprise pour en obtenir un nouveau.",
  "This quote is no longer available.": "Ce devis n’est plus disponible.",
  "This quote is closed for messages.": "Ce devis n’accepte plus de messages.",
  "You've sent several messages just now. Please wait a few minutes.":
    "Vous venez d’envoyer plusieurs messages. Merci de patienter quelques minutes.",
  "Write a message first.": "Écrivez d’abord un message.",
  "That's a bit long. Please shorten it.": "C’est un peu long. Merci de raccourcir.",
  "Something went wrong. Please try again.": "Une erreur s’est produite. Veuillez réessayer.",
  "Messages aren't available yet. Please contact the business directly.":
    "Les messages ne sont pas encore disponibles. Contactez directement l’entreprise.",
  "Sent. The business will see your message.": "Envoyé. L’entreprise verra votre message.",
  "Check your message.": "Vérifiez votre message.",
  "Contact {business}": "Contacter {business}",
  "Send a message and they'll get back to you.": "Envoyez un message, vous recevrez bientôt une réponse.",
  "This form isn't available": "Ce formulaire n’est pas disponible",
  "The link may be old, or the business has turned the form off.": "Le lien est peut-être ancien, ou l’entreprise a désactivé le formulaire.",
  "Thanks, your message was sent.": "Merci, votre message a été envoyé.",
  "They'll get back to you as soon as they can.": "Vous recevrez une réponse dès que possible.",
  "Your name": "Votre nom",
  Email: "E-mail",
  Phone: "Téléphone",
  "Email or phone, whichever you prefer.": "E-mail ou téléphone, comme vous préférez.",
  "Company (optional)": "Entreprise (facultatif)",
  "How can they help?": "Comment peut-on vous aider ?",
  "Please check the highlighted fields.": "Veuillez vérifier les champs indiqués.",
  "This form is not available.": "Ce formulaire n’est pas disponible.",
  "This form is no longer accepting inquiries.": "Ce formulaire n’accepte plus de demandes.",
  "This form is receiving a lot of messages right now. Please try again in an hour.":
    "Ce formulaire reçoit beaucoup de messages en ce moment. Réessayez dans une heure.",
  "We couldn't send your message. Please try again.": "Votre message n’a pas pu être envoyé. Veuillez réessayer.",
  "Enter a name.": "Saisissez un nom.",
  "Enter a valid email address.": "Saisissez une adresse e-mail valide.",
  "Use digits, spaces and + ( ) - . / only.": "Utilisez uniquement des chiffres, des espaces et + ( ) - . /",
  "Leave an email address or a phone number so they can reply.":
    "Laissez une adresse e-mail ou un numéro de téléphone pour qu’on puisse vous répondre.",
  "Write something first.": "Écrivez d’abord quelque chose.",
};

const es: Dictionary = {
  "A credit note from": "Una factura rectificativa de",
  "Credit note": "Factura rectificativa",
  "Credit note date": "Fecha de la rectificativa",
  "Corrects invoice": "Corrige la factura",
  "This credit note corrects invoice {number}: {amount} less to pay.": "Esta factura rectificativa corrige la factura {number}: {amount} menos a pagar.",
  "This credit note has been cancelled.": "Esta factura rectificativa ha sido anulada.",
  Credited: "Abonado",
  "Credited in full. Nothing is due.": "Abonada por completo. No hay nada que pagar.",
  "Deposit due now": "Anticipo a pagar ahora",
  "Still to pay": "Pendiente de pago",
  "Paid so far": "Ya pagado",
  "Deposit ({percent})": "Anticipo ({percent})",
  "Starting at": "Desde",
  "Choose an option": "Elija una opción",
  "Recommended": "Recomendado",
  "Included in every option": "Incluido en todas las opciones",
  "Optional extras": "Extras opcionales",
  "Tick what you'd like to add.": "Marque lo que desea añadir.",
  "Your choice": "Su elección",
  "Choose one of the options first.": "Elija primero una de las opciones.",
  "Deposit to start ({percent})": "Anticipo para empezar ({percent})",
  "Payments received": "Pagos recibidos",
  "Please pay the deposit of {amount} first.": "Por favor, pague primero el anticipo de {amount}.",
  "Pay online": "Pagar en línea",
  "Opens a secure payment page from {business}.": "Abre una página de pago segura de {business}.",
  "Or pay by bank transfer": "O paga por transferencia",
  "A quote from": "Un presupuesto de",
  "An invoice from": "Una factura de",
  "Accepted and signed by {name}": "Aceptado y firmado por {name}",
  "You accepted this quote": "Ha aceptado este presupuesto",
  "{date} · Your answer has gone straight to {business}.": "{date} · Su respuesta se ha enviado directamente a {business}.",
  "You declined this quote.": "Ha rechazado este presupuesto.",
  "You declined this quote on {date}.": "Ha rechazado este presupuesto el {date}.",
  "This quote expired on {date}. Please ask {business} for a new one.": "Este presupuesto caducó el {date}. Pida uno nuevo a {business}.",
  "For {name}": "Para {name}",
  Total: "Total",
  Date: "Fecha",
  "Valid until": "Válido hasta",
  "No end date": "Sin fecha de fin",
  "{rate} tax": "{rate} IVA",
  Subtotal: "Subtotal",
  Tax: "IVA",
  "Note from {business}": "Nota de {business}",
  Photos: "Fotos",
  Messages: "Mensajes",
  "Questions about this quote?": "¿Preguntas sobre este presupuesto?",
  "Ask {business} here. Your message and their answer stay on this page.":
    "Pregunte a {business} aquí. Su mensaje y la respuesta quedan en esta página.",
  "Secure link · only people with this link can see it": "Enlace seguro · solo quien tenga este enlace puede verlo",
  "Print or save as PDF": "Imprimir o guardar como PDF",
  "Sent with": "Enviado con",
  "This quote isn't available": "Este presupuesto no está disponible",
  "This invoice isn't available": "Esta factura no está disponible",
  "The link may be old, or the business is revising it. Please contact them for an up-to-date link.":
    "Puede que el enlace sea antiguo o que la empresa esté revisando el documento. Contáctela para obtener un enlace actualizado.",
  From: "De",
  "Bill to": "Facturar a",
  "VAT / Reg. no. {id}": "NIF / IVA {id}",
  "Paid, thank you!": "¡Pagada, gracias!",
  "This invoice has been cancelled. Nothing is due.": "Esta factura ha sido anulada. No hay nada que pagar.",
  "This invoice was due on {date}.": "Esta factura vencía el {date}.",
  "Amount due": "Importe a pagar",
  "Invoice date": "Fecha de factura",
  "Due date": "Fecha de vencimiento",
  "How to pay": "Cómo pagar",
  "Please mention {number} with your payment.": "Indique {number} en su pago.",
  "Scan with your banking app to pay": "Escanee con la app de su banco para pagar",
  Copy: "Copiar",
  Copied: "Copiado",
  "Accept quote": "Aceptar presupuesto",
  Decline: "Rechazar",
  "You're accepting this quote for {total}. Your answer goes straight to the business.":
    "Está aceptando este presupuesto por {total}. Su respuesta va directamente a la empresa.",
  "Your full name, as your signature": "Su nombre completo, como firma",
  "Accept and sign": "Aceptar y firmar",
  "Go back": "Volver",
  "Decline this quote? You can still contact the business if you change your mind.":
    "¿Rechazar este presupuesto? Puede contactar con la empresa si cambia de opinión.",
  "Why? (optional)": "¿Por qué? (opcional)",
  "For example: the price, the timing, or we went with someone else.": "Por ejemplo: el precio, los plazos o hemos elegido a otra empresa.",
  "Yes, decline": "Sí, rechazar",
  "Sending…": "Enviando…",
  You: "Usted",
  "Message {business}": "Mensaje a {business}",
  "Ask a question or for a change, for example a different start date.": "Haga una pregunta o pida un cambio, por ejemplo otra fecha de inicio.",
  "Send message": "Enviar mensaje",
  "Please fix the highlighted field.": "Revise el campo marcado.",
  "This quote is not available.": "Este presupuesto no está disponible.",
  "Type your full name to accept.": "Escriba su nombre completo para aceptar.",
  "Use at most {n} characters.": "Máximo {n} caracteres.",
  "This quote has already been answered.": "Este presupuesto ya ha sido respondido.",
  "This quote has expired. Please contact the business for a new one.": "Este presupuesto ha caducado. Contacte con la empresa para obtener uno nuevo.",
  "This quote is no longer available.": "Este presupuesto ya no está disponible.",
  "This quote is closed for messages.": "Este presupuesto ya no admite mensajes.",
  "You've sent several messages just now. Please wait a few minutes.": "Acaba de enviar varios mensajes. Espere unos minutos.",
  "Write a message first.": "Escriba primero un mensaje.",
  "That's a bit long. Please shorten it.": "Es un poco largo. Acórtelo, por favor.",
  "Something went wrong. Please try again.": "Algo ha salido mal. Inténtelo de nuevo.",
  "Messages aren't available yet. Please contact the business directly.":
    "Los mensajes aún no están disponibles. Contacte directamente con la empresa.",
  "Sent. The business will see your message.": "Enviado. La empresa verá su mensaje.",
  "Check your message.": "Revise su mensaje.",
  "Contact {business}": "Contactar con {business}",
  "Send a message and they'll get back to you.": "Envíe un mensaje y le responderán pronto.",
  "This form isn't available": "Este formulario no está disponible",
  "The link may be old, or the business has turned the form off.":
    "Puede que el enlace sea antiguo o que la empresa haya desactivado el formulario.",
  "Thanks, your message was sent.": "Gracias, su mensaje se ha enviado.",
  "They'll get back to you as soon as they can.": "Le responderán lo antes posible.",
  "Your name": "Su nombre",
  Email: "Correo electrónico",
  Phone: "Teléfono",
  "Email or phone, whichever you prefer.": "Correo o teléfono, lo que prefiera.",
  "Company (optional)": "Empresa (opcional)",
  "How can they help?": "¿En qué pueden ayudarle?",
  "Please check the highlighted fields.": "Revise los campos marcados.",
  "This form is not available.": "Este formulario no está disponible.",
  "This form is no longer accepting inquiries.": "Este formulario ya no acepta solicitudes.",
  "This form is receiving a lot of messages right now. Please try again in an hour.":
    "Este formulario está recibiendo muchos mensajes ahora. Inténtelo de nuevo en una hora.",
  "We couldn't send your message. Please try again.": "No hemos podido enviar su mensaje. Inténtelo de nuevo.",
  "Enter a name.": "Introduzca un nombre.",
  "Enter a valid email address.": "Introduzca un correo electrónico válido.",
  "Use digits, spaces and + ( ) - . / only.": "Use solo cifras, espacios y + ( ) - . /",
  "Leave an email address or a phone number so they can reply.": "Deje un correo o un teléfono para que puedan responderle.",
  "Write something first.": "Escriba algo primero.",
};

const DICTIONARIES: Record<Exclude<Locale, "en">, Dictionary> = { nl, de, fr, es };

/**
 * Translates an English text, filling {placeholders} from `vars`. A text
 * with a number in it ("Use at most 120 characters.") also matches the
 * entry written with {n}.
 */
export function t(locale: Locale, text: string, vars: Record<string, string | number> = {}): string {
  let out = text;
  if (locale !== "en") {
    const dict = DICTIONARIES[locale];
    if (dict[text] !== undefined) out = dict[text];
    else {
      const n = text.match(/\d+/)?.[0];
      const generic = n !== undefined ? text.replace(/\d+/, "{n}") : null;
      if (generic && dict[generic] !== undefined) {
        out = dict[generic];
        vars = { n: n as string, ...vars };
      }
    }
  }
  return out.replace(/\{(\w+)\}/g, (whole, key: string) => (vars[key] !== undefined ? String(vars[key]) : whole));
}

/** Every text of a form's text list, translated; {placeholders} stay for the form to fill. */
export function translateAll<T extends Record<string, string>>(locale: Locale, texts: T): T {
  if (locale === "en") return texts;
  return Object.fromEntries(Object.entries(texts).map(([k, v]) => [k, t(locale, v)])) as T;
}

/** A long date ("9 december 2026") in the customer's language. */
export function longDate(iso: string, locale: Locale): string {
  return new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso).toLocaleDateString(intlLocale(locale), {
    dateStyle: "long",
    ...(iso.length === 10 ? { timeZone: "UTC" } : {}),
  });
}

/** Translates an action's message and field errors (they are written in English). */
export function translateState<S extends { message?: string; fieldErrors?: Record<string, string[] | undefined> }>(state: S, locale: Locale): S {
  if (locale === "en") return state;
  return {
    ...state,
    message: state.message ? t(locale, state.message) : state.message,
    fieldErrors: state.fieldErrors
      ? Object.fromEntries(Object.entries(state.fieldErrors).map(([k, v]) => [k, v?.map((m) => t(locale, m))]))
      : state.fieldErrors,
  };
}
