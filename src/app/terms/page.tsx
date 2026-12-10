import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, type LegalSection } from "@/components/legal-page";
import { CONTACT_EMAIL, OPERATOR } from "@/components/site-footer";

export const metadata: Metadata = {
  title: "Terms",
  description: "The terms for using Meridian, in plain language.",
};

const mail = (
  <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-ink underline decoration-signal decoration-2 underline-offset-2">
    {CONTACT_EMAIL}
  </a>
);

const SECTIONS: LegalSection[] = [
  {
    title: "Who we are",
    body: (
      <p>
        Meridian is run by {OPERATOR} (&ldquo;we&rdquo;, &ldquo;us&rdquo;). You can reach us at {mail}. These terms apply when you create an account
        or use Meridian for your business.
      </p>
    ),
  },
  {
    title: "What Meridian does",
    body: (
      <>
        <p>
          Meridian helps businesses collect inquiries, send quotes and invoices, and keep track of customers and payments. Meridian is in early
          access: features can change while we build it, and we&apos;ll tell you about changes that affect how you work.
        </p>
        <p>Meridian is a tool for businesses. You must be at least 18 and use it for your own business or the business that invited you.</p>
      </>
    ),
  },
  {
    title: "Your account",
    body: (
      <p>
        Give us correct details, keep your password to yourself and tell us straight away if you think someone else is using your account. You&apos;re
        responsible for what happens in your account, including what teammates you invite do in your business.
      </p>
    ),
  },
  {
    title: "Your data stays yours",
    body: (
      <>
        <p>
          Everything you put in Meridian (your business details, customers, quotes, invoices and notes) belongs to you. You let us store and process
          it only so we can run Meridian for you. We don&apos;t sell it and we don&apos;t use it for advertising.
        </p>
        <p>
          When you add your customers&apos; details, you decide what goes in and you&apos;re responsible for having a good reason to use them. We
          process that information on your behalf. The <Link href="/privacy" className="font-semibold text-ink underline decoration-signal decoration-2 underline-offset-2">privacy policy</Link> explains how.
        </p>
      </>
    ),
  },
  {
    title: "Using Meridian fairly",
    body: (
      <p>
        Don&apos;t use Meridian for anything illegal, to send spam or misleading quotes or invoices, to harass anyone, or to try to get into data that
        isn&apos;t yours. Don&apos;t try to break, overload or copy the service. We can suspend an account that does these things.
      </p>
    ),
  },
  {
    title: "Community",
    body: (
      <>
        <p>
          The Community lets people signed in to Meridian make a profile, post about their work and message each other. You&apos;re responsible
          for what you post and send. Be honest about who you are and what you&apos;ve done: education and work on a profile are written by its
          owner and Meridian doesn&apos;t check them, so treat them as claims, not proof.
        </p>
        <p>
          No spam, scams, harassment, hate, adult content, fake profiles or other people&apos;s private details. Anyone can block or report a person
          or post. A post reported by several people is hidden automatically, and we may remove content or close accounts that break these rules.
          Meridian isn&apos;t a party to any deal you make with someone you meet there.
        </p>
      </>
    ),
  },
  {
    title: "Quotes, invoices and payments",
    body: (
      <>
        <p>
          Meridian prepares and sends your documents, but the deal is between you and your customer. Check that your prices, VAT and invoice details
          are right and meet the rules where you work.
        </p>
        <p>
          Meridian doesn&apos;t handle money. Customers pay you directly, for example by bank transfer. The payment QR code on euro invoices is a
          convenience that fills in your bank details; always check the details you set.
        </p>
      </>
    ),
  },
  {
    title: "Markets",
    body: (
      <p>
        The Markets page shows prices from TradingView for information only. It isn&apos;t investment advice, prices can be delayed, and Meridian
        doesn&apos;t buy, sell or hold investments for anyone. Any investment decision is yours.
      </p>
    ),
  },
  {
    title: "Partner links",
    body: (
      <p>
        Some pages link to partners, such as a licensed broker. If you open an account through one of those links, we may receive a fee from
        the partner; it costs you nothing extra and we mark these links as partner links. The partner&apos;s own terms apply to anything you do
        with them, and we aren&apos;t responsible for their services.
      </p>
    ),
  },
  {
    title: "Plans and payment",
    body: (
      <>
        <p>
          Meridian has a Free plan and paid plans (Pro and Team), listed with their prices on our home page and in each business&apos;s Plan
          page. Free has limits, such as 10 quotes and 10 invoices a month and one person. Until paid plans start, every business has early
          access: everything in Team, free, with a small &ldquo;Sent with Meridian&rdquo; line on its quotes and invoices. When paid plans
          start, businesses that exist then keep early access for 30 days afterwards, and their Plan page shows when it ends.
        </p>
        <p>
          Paid plans are per business and billed monthly in advance through Stripe, our payment provider. They renew each month until you
          cancel. You can cancel or change plans at any time under Plan, then Manage billing: a cancellation takes effect at the end of the
          month you&apos;ve paid for, and moving up takes effect straight away with the difference charged pro rata. We don&apos;t refund
          part-months, except where the law gives you that right.
        </p>
        <p>
          If a payment fails, we keep your plan for a few days while Stripe retries, then the business moves to Free. Moving to Free never deletes
          anything: your people, quotes and invoices stay, and only new ones are limited. We&apos;ll tell you at least 30 days before we raise
          the price of a plan you&apos;re on, and you can cancel before it applies.
        </p>
        <p id="invites">
          Invite links: each business has a link it can share. While a business has early access, each other business that joins through its
          link and sends its first real quote or invoice adds one month to its early access after paid plans start, up to 12 months. A person
          counts once, and joining a business you&apos;re already part of doesn&apos;t count. Invites that are faked or bought don&apos;t count,
          and we may remove months earned that way.
        </p>
      </>
    ),
  },
  {
    title: "Availability",
    body: (
      <p>
        We work to keep Meridian running and your data safe, but we can&apos;t promise it will never be down or never have a bug. Meridian is
        provided as it is. Keep your own copies of important documents; you can download your invoices and customers at any time.
      </p>
    ),
  },
  {
    title: "Ending",
    body: (
      <p>
        You can stop using Meridian whenever you like. To close your account and have your data deleted, email {mail}. We can end or suspend an
        account that seriously or repeatedly breaks these terms, and will tell you why unless the law prevents it.
      </p>
    ),
  },
  {
    title: "Liability",
    body: (
      <p>
        As far as the law allows, we aren&apos;t responsible for indirect losses such as lost profit, lost business or lost data, and our total
        liability is limited to the greater of €100 or what you paid us in the 12 months before the claim. Nothing in these terms limits liability
        that the law doesn&apos;t allow us to limit, such as for fraud or gross negligence.
      </p>
    ),
  },
  {
    title: "Changes and law",
    body: (
      <>
        <p>
          We may update these terms. We&apos;ll post the new version here and email you about important changes before they apply. If you keep
          using Meridian after that, the new terms apply.
        </p>
        <p>
          These terms are governed by the law of the country where {OPERATOR} is established, and disputes go to its courts, unless the law of
          your own country gives you other rights.
        </p>
      </>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms"
      updated="10 December 2026"
      intro={<p>The deal, in plain language: you run your business, we run the tool, your data stays yours.</p>}
      sections={SECTIONS}
    />
  );
}
