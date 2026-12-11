/**
 * English texts of the forms customers fill in. The page translates them
 * (translateAll) and hands them to the form, so the browser never loads
 * the dictionaries.
 */

export const RESPOND_TEXTS = {
  accept: "Accept quote",
  decline: "Decline",
  accepting: "You're accepting this quote for {total}. Your answer goes straight to the business.",
  signature: "Your full name, as your signature",
  acceptAndSign: "Accept and sign",
  goBack: "Go back",
  declineConfirm: "Decline this quote? You can still contact the business if you change your mind.",
  why: "Why? (optional)",
  whyPlaceholder: "For example: the price, the timing, or we went with someone else.",
  yesDecline: "Yes, decline",
  sending: "Sending…",
};
export type RespondTexts = typeof RESPOND_TEXTS;

export const CHOICE_TEXTS = {
  chooseOption: "Choose an option",
  recommended: "Recommended",
  everyOption: "Included in every option",
  extras: "Optional extras",
  extrasHint: "Tick what you'd like to add.",
  yourChoice: "Your choice",
  subtotal: "Subtotal",
  tax: "Tax",
  total: "Total",
  rateTax: "{rate} tax",
  deposit: "Deposit to start ({percent})",
};
export type ChoiceTexts = typeof CHOICE_TEXTS;

export const ASK_TEXTS = {
  label: "Message {business}",
  placeholder: "Ask a question or for a change, for example a different start date.",
  send: "Send message",
  sending: "Sending…",
};
export type AskTexts = typeof ASK_TEXTS;

export const INQUIRY_TEXTS = {
  thanks: "Thanks, your message was sent.",
  soon: "They'll get back to you as soon as they can.",
  name: "Your name",
  email: "Email",
  phone: "Phone",
  phoneHint: "Email or phone, whichever you prefer.",
  company: "Company (optional)",
  message: "How can they help?",
  send: "Send message",
  sending: "Sending…",
};
export type InquiryTexts = typeof INQUIRY_TEXTS;

export const BOOKING_TEXTS = {
  pickDay: "Pick a day",
  pickTime: "Pick a time",
  noTimes: "No free times right now. Send a message instead.",
  yourTime: "Your time",
  change: "Change",
  name: "Your name",
  email: "Email",
  phone: "Phone",
  phoneHint: "Email or phone, whichever you prefer.",
  message: "Anything they should know? (optional)",
  book: "Book this time",
  booking: "Booking…",
  thanks: "Booked! See you then.",
  soon: "They'll contact you to confirm.",
};
export type BookingTexts = typeof BOOKING_TEXTS;
