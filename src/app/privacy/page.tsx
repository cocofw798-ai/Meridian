import type { Metadata } from "next";
import { LegalPage, type LegalSection } from "@/components/legal-page";
import { CONTACT_EMAIL, OPERATOR } from "@/components/site-footer";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What Meridian stores, why, who helps us run it and your rights.",
};

const mail = (
  <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-ink underline decoration-signal decoration-2 underline-offset-2">
    {CONTACT_EMAIL}
  </a>
);

const PROCESSORS: Array<{ name: string; what: string }> = [
  { name: "Supabase", what: "Database and sign-in. Your data is stored in Supabase's EU region (Stockholm, Sweden)." },
  { name: "Vercel", what: "Hosting: runs the website and delivers pages to your browser." },
  {
    name: "Stripe",
    what: "Payments for Pro and Team. Stripe collects the card and billing details on its own pages; we never see or store card numbers. We keep the plan, its status and dates, and Stripe's customer and subscription references.",
  },
  {
    name: "Your browser's push service",
    what: "Only if you switch on phone notifications. Google, Apple, Mozilla or Microsoft (depending on your browser) delivers them. The message is encrypted for your device, so they can't read it; they see that a notification was sent.",
  },
  {
    name: "Resend",
    what: "Only when a business sends a quote, invoice or reminder by email from Meridian. Resend delivers the email; it receives the customer's email address, the business's name and the message. We keep a record of what was sent: the address, when, and whether it was delivered.",
  },
  {
    name: "Twilio",
    what: "Only when a business sends a quote, invoice or reminder by text message from Meridian. Twilio delivers the text; it receives the customer's phone number and the message. We keep a record of what was sent: the number, when, and whether it was delivered.",
  },
  {
    name: "TradingView",
    what: "Only if you choose to show live prices on the Markets page. Your browser then loads TradingView's widgets directly, and TradingView receives your IP address and sets its own cookies under its privacy policy.",
  },
];

const SECTIONS: LegalSection[] = [
  {
    title: "Who is responsible",
    body: (
      <p>
        {OPERATOR} runs Meridian and is responsible for the personal data in your account. Questions or requests: {mail}.
      </p>
    ),
  },
  {
    title: "What we store",
    body: (
      <ul className="list-disc space-y-2 pl-5">
        <li>
          <b className="text-ink">Your account:</b> your name, email address and password. Passwords are stored hashed, never in plain text.
        </li>
        <li>
          <b className="text-ink">Your business:</b> what you enter, such as business details, logo, customers and their contact details, leads,
          quotes, invoices, prices and notes.
        </li>
        <li>
          <b className="text-ink">What your customers do:</b> inquiries sent through your form, when a quote or invoice was opened, questions they ask,
          and the name and date when they accept a quote.
        </li>
        <li>
          <b className="text-ink">An activity log:</b> which teammate changed what in your business, and when.
        </li>
        <li>
          <b className="text-ink">Invite links:</b> if you sign up through another business&apos;s invite link, we keep its code with your account.
          That business then sees your business&apos;s name, the day it joined and whether it has sent its first quote or invoice, and nothing
          else.
        </li>
        <li>
          <b className="text-ink">Community, only if you join it:</b> your profile (name, headline, about, town, website, education and work), your
          posts, the messages you send and receive, and the people you block or report. Your profile and posts are visible to everyone signed in to
          Meridian; messages only to the two people in the conversation. We look at reported content to keep the community safe, and may remove
          posts or suspend accounts that break the Terms.
        </li>
        <li>
          <b className="text-ink">Your page and the directory:</b> if you publish a business page, anyone with its link sees what you put on it. If
          you also list it in the directory, people signed in to Meridian can find it there.
        </li>
        <li>
          <b className="text-ink">Feedback you send:</b> the message, the page you were on and your account, so we can reply.
        </li>
        <li>
          <b className="text-ink">Totals for running Meridian:</b> we count sign-ups, businesses and sent documents. These counts never show anyone&apos;s
          quotes, invoices or customers.
        </li>
      </ul>
    ),
  },
  {
    title: "Why",
    body: (
      <>
        <p>
          To run Meridian for you (our agreement with you), to keep it secure and prevent abuse (our legitimate interest), and to send the emails
          the service needs, such as confirming your address or resetting your password.
        </p>
        <p>We don&apos;t sell your data, we don&apos;t show ads, and we don&apos;t use analytics or tracking tools.</p>
      </>
    ),
  },
  {
    title: "Your customers' details",
    body: (
      <p>
        For the customer information you add, your business decides what is collected and why, and we process it on your behalf. If one of your
        customers asks about their data, they should contact your business; we&apos;ll help you answer.
      </p>
    ),
  },
  {
    title: "Who helps us run Meridian",
    body: (
      <>
        <ul className="space-y-2">
          {PROCESSORS.map((p) => (
            <li key={p.name}>
              <b className="text-ink">{p.name}:</b> {p.what}
            </li>
          ))}
        </ul>
        <p>
          Some of these companies are based in the United States. Where data leaves the European Economic Area, it is covered by their data
          processing terms, including the EU Standard Contractual Clauses.
        </p>
      </>
    ),
  },
  {
    title: "Cookies and storage",
    body: (
      <p>
        Meridian sets only the cookies needed to keep you signed in. Your browser also remembers that you&apos;ve seen the opening screen (for this
        visit), your light or dark setting and, if you use it, your Markets watchlist. To work without a connection, the app keeps copies of up to
        60 app pages you opened recently on your device; signing out deletes them. The free invoice maker keeps the invoice you&apos;re making in
        your browser, and never sends it to us. All of this stays on your device. There are no advertising
        or tracking cookies. If you follow
        a partner link on the Markets page, you leave Meridian and the partner may record that you came from us, which is how a referral fee
        works, under its own privacy policy. We don&apos;t send partners your account details.
      </p>
    ),
  },
  {
    title: "How long",
    body: (
      <p>
        We keep your data while your account is open. When you ask us to close your account, we delete your data, except anything we must keep by
        law. Backups are overwritten on a rolling basis.
      </p>
    ),
  },
  {
    title: "Your rights",
    body: (
      <>
        <p>
          You can ask to see, correct, download or delete your data, or object to how we use it. Many of these you can do yourself in Meridian:
          edit your details, download invoices, quotes and customers as spreadsheets, and delete your community profile and posts. For anything
          else, email {mail}.
        </p>
        <p>You can also complain to the data protection authority in your country.</p>
      </>
    ),
  },
  {
    title: "Security",
    body: (
      <p>
        Everything travels over encrypted connections. Each business&apos;s data is kept apart at the database level, and those rules are tested
        automatically on every change.
      </p>
    ),
  },
  {
    title: "Changes",
    body: <p>If we change this policy, we&apos;ll post the new version here and tell you about important changes before they apply.</p>,
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy"
      updated="11 December 2026"
      intro={<p>What Meridian stores, why, who helps us run it, and what you can ask of us. No ads, no tracking.</p>}
      sections={SECTIONS}
    />
  );
}
