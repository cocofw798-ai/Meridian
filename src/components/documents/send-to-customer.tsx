import { Icon } from "@/components/icons";
import { T } from "@/components/i18n/lang-provider";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { relativeTime } from "@/lib/format";
import { sendToCustomer } from "@/modules/sending/actions";
import type { SentMessage } from "@/modules/sending/queries";
import { localeForTimeZone } from "@/modules/sending/messages";
import { LOCALES, type Locale } from "@/lib/i18n/public";

/** The language the message goes out in; the customer's page opens in it too. */
function LangSelect({ value }: { value: Locale }) {
  return (
    <select
      name="lang"
      defaultValue={value}
      aria-label="Language of the message"
      className="shrink-0 rounded-xl border border-white/15 bg-white/5 px-2.5 text-sm font-medium text-chrome-ink uppercase"
    >
      {LOCALES.map((l) => (
        <option key={l} value={l} className="text-ink">
          {l.toUpperCase()}
        </option>
      ))}
    </select>
  );
}

/**
 * "Email it" and "Text it" buttons on a dark panel, for a sent quote or
 * invoice, with what Meridian already sent below. Shows nothing until email
 * or text messages are set up on the server.
 */
export function SendToCustomer({
  orgId,
  kind,
  id,
  email,
  phone,
  channels,
  sent,
  timeZone,
  canSend,
}: {
  orgId: string;
  kind: "quote" | "invoice";
  id: string;
  email: string | null;
  phone: string | null;
  channels: { email: boolean; sms: boolean };
  sent: SentMessage[];
  timeZone: string;
  canSend: boolean;
}) {
  if (!channels.email && !channels.sms) return null;
  const lang = localeForTimeZone(timeZone);

  const hidden = (channel: "email" | "sms") => (
    <>
      <input type="hidden" name="organizationId" value={orgId} />
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="channel" value={channel} />
    </>
  );

  return (
    <div className="mt-4 space-y-2 border-t border-white/10 pt-4">
      <p className="text-xs font-semibold tracking-wide text-chrome-soft uppercase">
        <T>Or let Meridian send it</T>
      </p>
      {canSend && channels.email ? (
        email ? (
          <ActionForm action={sendToCustomer} className="space-y-2">
            {hidden("email")}
            <div className="flex gap-2">
              <SubmitButton
                variant="onDark"
                className="min-w-0 flex-1 justify-start"
                pendingLabel="Sending…"
              >
                <Icon name="mail" className="h-4 w-4 shrink-0 text-brand-400" />
                <span className="truncate">
                  <T vars={{ to: email }}>{"Email to {to}"}</T>
                </span>
              </SubmitButton>
              <LangSelect value={lang} />
            </div>
          </ActionForm>
        ) : (
          <p className="text-sm text-chrome-soft">
            <T>Add the customer&apos;s email address to send it from here.</T>
          </p>
        )
      ) : null}
      {canSend && channels.sms ? (
        phone ? (
          <ActionForm action={sendToCustomer} className="space-y-2">
            {hidden("sms")}
            <div className="flex gap-2">
              <SubmitButton
                variant="onDark"
                className="min-w-0 flex-1 justify-start"
                pendingLabel="Sending…"
              >
                <Icon
                  name="smartphone"
                  className="h-4 w-4 shrink-0 text-brand-400"
                />
                <span className="truncate">
                  <T vars={{ to: phone }}>{"Text message to {to}"}</T>
                </span>
              </SubmitButton>
              <LangSelect value={lang} />
            </div>
          </ActionForm>
        ) : (
          <p className="text-sm text-chrome-soft">
            <T>Add a phone number to the customer to text it from here.</T>
          </p>
        )
      ) : null}
      {sent.length > 0 ? (
        <ul className="space-y-1 pt-1 text-sm">
          {sent.slice(0, 4).map((m) => (
            <li key={m.id} className="flex items-start gap-2 text-chrome-soft">
              <Icon
                name={
                  m.status === "failed"
                    ? "x"
                    : m.status === "sent"
                      ? "check"
                      : "clock"
                }
                className={`mt-0.5 h-4 w-4 shrink-0 ${m.status === "failed" ? "text-red-400" : m.status === "sent" ? "text-brand-400" : ""}`}
              />
              <span className="min-w-0">
                <span className="text-chrome-ink">
                  {m.status === "failed" ? (
                    <T>Not delivered</T>
                  ) : m.automatic ? (
                    <T>Automatic reminder</T>
                  ) : m.channel === "email" ? (
                    <T>Emailed</T>
                  ) : (
                    <T>Texted</T>
                  )}
                </span>
                {" · "}
                <span className="break-all">{m.recipient}</span>
                {" · "}
                {relativeTime(m.createdAt, timeZone)}
                {m.status === "failed" && m.error ? (
                  <span className="block text-xs">{m.error}</span>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
