import { Icon } from "@/components/icons";
import { buttonClasses } from "@/components/ui/button";
import { brokerLink } from "@/lib/broker";

/**
 * "Ready to invest?" card with the partner broker's affiliate link. Says
 * plainly that Meridian may earn a fee and that this isn't advice. Renders
 * nothing until a link is configured in lib/broker.ts.
 */
export function BrokerCard() {
  const broker = brokerLink();
  if (!broker) return null;
  return (
    <section aria-labelledby="broker-title" className="spotlight relative overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-card sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-400 via-brand-500 to-plum-500 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.3)]">
          <Icon name="trendingUp" className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-ink-soft">Partner</p>
          <h2 id="broker-title" className="mt-0.5 text-lg font-semibold tracking-tight">
            Ready to invest? Open an account with {broker.name}.
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-soft">
            {broker.name} is a licensed broker, separate from Meridian. If you open an account through this link, Meridian may earn a fee from{" "}
            {broker.name}; it costs you nothing extra. This isn&apos;t advice: the value of investments can go down as well as up, and you can
            lose money.
          </p>
          {broker.riskWarning ? <p className="mt-2 max-w-2xl text-xs leading-relaxed text-ink-faint">{broker.riskWarning}</p> : null}
          <a href={broker.url} target="_blank" rel="sponsored noopener noreferrer" className={buttonClasses("primary", "sm", "mt-4")}>
            Go to {broker.name} <Icon name="arrowRight" className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </section>
  );
}
