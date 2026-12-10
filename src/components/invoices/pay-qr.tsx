import { qrPath } from "@/lib/payment-qr";

/**
 * The scan-to-pay code on an invoice. Hidden on phones (you can't scan
 * your own screen; the copy button is there for that), shown on bigger
 * screens and on paper.
 */
export function PayQr({ payload, label }: { payload: string; label: string }) {
  const { size, d } = qrPath(payload);
  return (
    <figure className="mt-4 hidden shrink-0 sm:mt-1 sm:block print:block">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={label}
        shapeRendering="crispEdges"
        className="h-32 w-32 rounded-lg bg-white print:ring-1 print:ring-line"
      >
        <path d={d} fill="#000" />
      </svg>
      <figcaption className="mt-1.5 w-32 text-center text-xs leading-snug text-chrome-soft print:text-ink-soft">{label}</figcaption>
    </figure>
  );
}
