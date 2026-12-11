import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { CopyField } from "@/components/ui/copy-field";

const BUTTON_STYLE =
  "display:inline-block;padding:12px 20px;border-radius:12px;background:#09090b;color:#ffffff;font:600 15px/1.2 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;text-decoration:none";

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

function buttonHtml(href: string, label: string) {
  return `<a href="${esc(href)}" target="_blank" rel="noopener" style="${BUTTON_STYLE}">${esc(label)}</a>`;
}

function badgeHtml(href: string, img: string) {
  return `<a href="${esc(href)}" target="_blank" rel="noopener"><img src="${esc(img)}" alt="Made with Meridian" width="124" height="40" style="border:0"></a>`;
}

/**
 * Copy-and-paste buttons for a website the business already has (or a
 * link-in-bio page), plus the "Made with Meridian" badge. Plain HTML with
 * inline styles, so it works in any website builder.
 */
export function WebsiteButtons({
  siteUrl,
  pageUrl,
  bookingOn,
  formUrl,
  inviteUrl,
}: {
  siteUrl: string;
  /** Null while the page isn't published. */
  pageUrl: string | null;
  bookingOn: boolean;
  formUrl: string | null;
  /** The business's invite link, so sign-ups through the badge count for them. */
  inviteUrl: string | null;
}) {
  const buttons: Array<{ label: string; href: string; what: string }> = [];
  if (pageUrl && bookingOn) buttons.push({ label: "Book online", href: pageUrl, what: "Opens your page, where visitors pick a time." });
  if (formUrl) buttons.push({ label: "Ask for a quote", href: formUrl, what: "Opens your inquiry form. Requests land in Leads." });
  if (pageUrl) buttons.push({ label: "See our page", href: pageUrl, what: "Opens your page." });

  return (
    <Card id="buttons">
      <CardHeader
        title="Buttons for your own website"
        description="Already have a website, or a link-in-bio page? Copy a button and paste it where you edit your site (look for “HTML” or “embed”)."
      />
      <CardBody className="space-y-6">
        {buttons.length === 0 ? (
          <p className="rounded-xl bg-muted p-4 text-sm text-ink-soft">
            Publish your page or turn on your inquiry form (in Leads) and your buttons show up here.
          </p>
        ) : (
          buttons.map((b) => (
            <div key={b.label} className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href={b.href}
                  target="_blank"
                  rel="noopener"
                  className="inline-block rounded-xl bg-zinc-950 px-5 py-3 text-[15px] leading-tight font-semibold text-white"
                >
                  {b.label}
                </a>
                <span className="text-xs text-ink-soft">{b.what}</span>
              </div>
              <CopyField label={`HTML for the \u201c${b.label}\u201d button`} value={buttonHtml(b.href, b.label)} />
            </div>
          ))
        )}

        <div className="space-y-3 border-t border-line pt-5">
          <p className="text-sm font-medium">&ldquo;Made with Meridian&rdquo; badge</p>
          <div className="flex flex-wrap items-center gap-3">
            {/* Static files from /public; nothing to optimize. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/badge.svg" alt="Made with Meridian" width={124} height={40} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/badge-light.svg" alt="Made with Meridian, light version" width={124} height={40} />
          </div>
          <p className="text-xs text-ink-soft">
            Optional, for the bottom of your website.{" "}
            {inviteUrl ? "It links to your invite link, so businesses that sign up through it count as your invites." : null}
          </p>
          <CopyField label="HTML for the dark badge" value={badgeHtml(inviteUrl ?? siteUrl, `${siteUrl}/badge.svg`)} />
          <CopyField label="HTML for the light badge" value={badgeHtml(inviteUrl ?? siteUrl, `${siteUrl}/badge-light.svg`)} />
        </div>
      </CardBody>
    </Card>
  );
}
